import { createPlayer, openMic } from "./audio";

/**
 * A live spoken conversation. Sound goes straight from her browser to the voice
 * service through a token that opens this one session, and Asha's answer comes back
 * as sound while it is still being thought of.
 */
export async function startLive({ session, withMic, onState, onHeard, onSaid, onAction, onProblem }) {
  const player = createPlayer({ rate: session.config.outputAudioFormat.rate, onStart: () => onState("speaking"), onEnd: () => onState("listening") });
  player.wake();
  let mic = null, closed = false, muted = false, waiting = 0, dropping = false, answerId = "", spoken = "", check = null;
  const socket = new WebSocket(session.url, ["ai-gateway-realtime.v1", `ai-gateway-auth.${session.token}`]);
  const send = (event) => { if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(event)); };

  const end = () => {
    if (closed) return;
    closed = true;
    clearTimeout(check);
    mic?.close();
    player.close();
    socket.close();
  };

  // She has cut in: silence at once, and ignore what is left of the old answer.
  const interrupted = () => {
    clearTimeout(check);
    if (player.isPlaying()) dropping = true;
    player.stop();
    onState("listening");
  };
  const useMic = async () => {
    if (mic) return;
    const opened = await openMic({
      rate: session.config.inputAudioFormat.rate, isPlaying: player.isPlaying,
      onSound: (audio) => send({ type: "input-audio-append", audio }),
      onSpeech: () => {
        if (!player.isPlaying()) return;
        // Asha goes quiet the moment she speaks. If it was only a cough, the service will not confirm it and Asha goes on.
        player.hold();
        clearTimeout(check);
        check = setTimeout(() => player.release(), 1100);
      },
      onSilence: () => { if (!player.isPlaying()) onState("thinking"); }
    });
    if (closed) { opened.close(); return; }
    mic = opened;
    mic.mute(muted);
  };

  const handle = async (event) => {
    switch (event.type) {
      case "speech-started": interrupted(); break;
      case "input-transcription-completed": onHeard(event.transcript, event.itemId); break;
      case "response-created": dropping = false; break;
      case "audio-delta":
        if (event.responseId !== answerId) { answerId = event.responseId; dropping = false; player.fresh(); }
        if (!dropping) player.add(event.delta);
        break;
      case "audio-transcript-delta":
        if (event.responseId !== answerId) { answerId = event.responseId; dropping = false; player.fresh(); }
        if (!dropping) onSaid(event.delta, event.responseId);
        break;
      case "function-call-arguments-done": {
        waiting += 1;
        if (!player.isPlaying()) onState("thinking");
        let input = {};
        try { input = JSON.parse(event.arguments || "{}"); } catch { /* treated as empty */ }
        const result = await onAction(event.name, input);
        waiting -= 1;
        send({ type: "conversation-item-create", item: { type: "function-call-output", callId: event.callId, name: event.name, output: JSON.stringify(result) } });
        if (!waiting) send({ type: "response-create" });
        break;
      }
      case "error": console.warn("Companion:", event.code ?? "error"); if (!ready) fail(); break;
      default:
    }
  };

  let ready = false, fail = () => {};
  await new Promise((resolve, reject) => {
    fail = () => { end(); reject(new Error("live")); };
    const timer = setTimeout(fail, 12000);
    socket.onopen = () => send({ type: "session-update", config: session.config });
    socket.onmessage = async ({ data }) => {
      const parsed = JSON.parse(typeof data === "string" ? data : await data.text());
      for (const event of Array.isArray(parsed) ? parsed : [parsed]) {
        if (!ready && ["session-created", "session-updated"].includes(event.type)) { ready = true; clearTimeout(timer); resolve(); }
        handle(event);
      }
    };
    socket.onclose = () => { clearTimeout(timer); if (!ready) { fail(); return; } if (!closed) { end(); onProblem("lost"); } };
    socket.onerror = () => { if (!ready) { clearTimeout(timer); fail(); } };
  });
  if (withMic) { try { await useMic(); } catch (problem) { onProblem(problem.name === "NotAllowedError" ? "blocked" : "nomic"); } }
  onState("listening");

  const say = (text) => { interrupted(); dropping = false; send({ type: "conversation-item-create", item: { type: "text-message", role: "user", text } }); send({ type: "response-create" }); onState("thinking"); };
  return {
    kind: "live", say, end, useMic,
    hasMic: () => Boolean(mic),
    mute(value) { muted = value; mic?.mute(value); },
    quiet: () => { if (player.isPlaying()) dropping = true; player.stop(); send({ type: "response-cancel" }); },
    replay: () => { if (!player.canReplay()) return false; player.replay(); return true; },
    lips: () => player.lips(), level: () => mic?.level() ?? 0
  };
}
