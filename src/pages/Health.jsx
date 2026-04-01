import { useEffect, useMemo, useState } from "react";
import Card from "../components/Card";
import InfoModal from "../components/InfoModal";
import VoiceInput from "../components/VoiceInput";

const supportCards = [
  {
    icon: "🌸",
    title: "Period Care",
    text: "Track cycle changes, manage cramps with rest and hydration, and seek local clinic help for heavy pain."
  },
  {
    icon: "🤰",
    title: "Pregnancy Support",
    text: "Get reminders for checkups, nutrition, and warning signs that need quick medical support."
  },
  {
    icon: "🧠",
    title: "Mental Health",
    text: "Share stress and sadness safely. Breathing practices and volunteer counseling can support recovery."
  }
];

const periodSections = [
  {
    heading: "Do's",
    items: [
      "Drink warm water and stay hydrated",
      "Eat iron-rich foods (spinach, dates, jaggery)",
      "Get enough rest and sleep",
      "Use clean sanitary products",
      "Track your cycle regularly",
      "Practice light exercise (walking, yoga)",
      "Use heat pads for cramps"
    ]
  },
  {
    heading: "Don'ts",
    items: [
      "Avoid junk food and excess caffeine",
      "Don't skip meals",
      "Avoid using unclean cloth/pads",
      "Don't ignore severe pain",
      "Avoid stress and overworking"
    ]
  },
  {
    heading: "What to Eat",
    items: [
      "Fruits: banana, apple, pomegranate",
      "Vegetables: spinach, carrot",
      "Iron foods: jaggery, dates",
      "Warm drinks: herbal tea"
    ]
  },
  {
    heading: "What to Avoid",
    items: ["Cold drinks", "Excess coffee", "Oily and processed foods"]
  }
];

const pregnancySections = [
  {
    heading: "Do's",
    items: [
      "Eat balanced meals regularly",
      "Take prenatal vitamins (if prescribed)",
      "Stay hydrated",
      "Get proper sleep",
      "Do light exercise (walking, stretching)",
      "Attend regular checkups",
      "Stay positive and relaxed"
    ]
  },
  {
    heading: "Don'ts",
    items: [
      "Avoid alcohol and smoking",
      "Avoid heavy lifting",
      "Avoid raw or undercooked food",
      "Avoid stress",
      "Avoid self-medication"
    ]
  },
  {
    heading: "What to Eat",
    items: [
      "Milk and dairy products",
      "Fruits (banana, apple, orange)",
      "Vegetables (spinach, broccoli)",
      "Protein (eggs, pulses)",
      "Nuts and dry fruits"
    ]
  },
  {
    heading: "What to Drink",
    items: ["Warm milk", "Fresh juices", "Coconut water", "Plenty of water"]
  },
  {
    heading: "What to Avoid",
    items: ["Caffeine (limit coffee/tea)", "Packaged food", "Unpasteurized milk"]
  }
];

const mentalSections = [
  {
    heading: "Mood Swings Help",
    items: [
      "Understand it's hormonal (normal)",
      "Take deep breaths",
      "Listen to calming music",
      "Talk to someone you trust",
      "Write your feelings (journaling)"
    ]
  },
  {
    heading: "How to Stay Strong",
    items: [
      "Practice self-love",
      "Avoid negative thoughts",
      "Take breaks when overwhelmed",
      "Do activities you enjoy",
      "Stay connected with loved ones"
    ]
  },
  {
    heading: "During Period / Pregnancy",
    items: [
      "Mood changes are normal",
      "Give yourself rest",
      "Avoid overthinking",
      "Eat properly",
      "Stay calm and relaxed"
    ]
  },
  {
    heading: "Quick Calming Techniques",
    items: [
      "Deep breathing (inhale 4 sec, exhale 4 sec)",
      "Meditation",
      "Gentle stretching",
      "Drink warm tea"
    ]
  }
];

const mockVolunteerPool = [
  { id: "VOL-204", role: "NGO", distance: "2 km away", status: "Available" },
  { id: "VOL-317", role: "Lawyer", distance: "3 km away", status: "Available" },
  { id: "VOL-412", role: "Helper", distance: "4 km away", status: "Available" }
];

function Health() {
  const [isPeriodOpen, setIsPeriodOpen] = useState(false);
  const [isPregnancyOpen, setIsPregnancyOpen] = useState(false);
  const [isMentalOpen, setIsMentalOpen] = useState(false);
  const [availableVolunteers, setAvailableVolunteers] = useState(8);
  const [locationLabel, setLocationLabel] = useState("Enable location to find nearby help");
  const [locationEnabled, setLocationEnabled] = useState(false);
  const [showVolunteerPreview, setShowVolunteerPreview] = useState(false);
  const [showNearbyHelpMessage, setShowNearbyHelpMessage] = useState(false);

  const nearbyVolunteers = useMemo(() => {
    return mockVolunteerPool.slice(0, 3).map((volunteer, index) => ({
      ...volunteer,
      name: volunteer.id,
      distance: `${index + 2} km away`
    }));
  }, []);

  useEffect(() => {
    const randomCount = Math.floor(Math.random() * 11) + 5;
    setAvailableVolunteers(randomCount);

    if (!navigator?.geolocation) {
      setLocationEnabled(false);
      setLocationLabel("Enable location to find nearby help");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      () => {
        setLocationEnabled(true);
        setLocationLabel("Support available near Chennai");
      },
      () => {
        setLocationEnabled(false);
        setLocationLabel("Enable location to find nearby help");
      },
      { timeout: 6000 }
    );
  }, []);

  const scrollToVoiceChat = () => {
    setIsPeriodOpen(false);
    setIsPregnancyOpen(false);
    setIsMentalOpen(false);

    const voiceChatElement = document.getElementById("health-voice-chat");
    if (voiceChatElement) {
      voiceChatElement.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const openModal = (title) => {
    if (title === "Period Care") {
      setIsPeriodOpen(true);
    }

    if (title === "Pregnancy Support") {
      setIsPregnancyOpen(true);
    }

    if (title === "Mental Health") {
      setIsMentalOpen(true);
    }
  };

  const handleVolunteerConnect = () => {
    setShowVolunteerPreview((prev) => !prev);
  };

  const handleSensitiveVoiceSignal = () => {
    setShowNearbyHelpMessage(true);
    setShowVolunteerPreview(true);
  };

  return (
    <div className="space-y-6">
      <p className="rounded-2xl bg-white/80 p-4 text-base font-semibold text-slate-700 shadow-lg">
        You are safe here, and your story matters.
      </p>
      <div id="health-voice-chat">
        <Card
          title="Let’s talk about your health"
          icon="🎙️"
          description="Tap and speak freely in Tamil, English, or Telugu. Built for women, with care and dignity."
        >
          <p className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">
            You can speak or report safely. Your identity is never shared.
          </p>
          <VoiceInput onSensitiveSignal={handleSensitiveVoiceSignal} />
          <p className="mt-3 text-xs font-semibold text-slate-500">
            We do not store personal identity. All reports are anonymous.
          </p>
        </Card>
      </div>

      <Card
        title="Support Available Near You"
        icon="🤝"
        description="You can connect with a verified volunteer instantly"
        className="border-emerald-100 bg-gradient-to-br from-emerald-50 via-white to-white"
      >
        <div className="rounded-2xl border border-emerald-100 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-emerald-500" aria-hidden="true">●</span>
            <span className="text-sm font-bold text-emerald-700">Online now</span>
            <span className="rounded-full bg-emerald-100 px-2 py-1 text-xs font-semibold text-emerald-800">
              {availableVolunteers} volunteers are currently available in your area
            </span>
          </div>

          <p className="mt-2 text-sm font-medium text-slate-700">{locationLabel}</p>
          <p className="mt-1 text-xs font-semibold text-slate-500">
            All volunteers are verified and your identity is protected
          </p>
          <p className="mt-1 text-xs font-semibold text-slate-500">We do not store personal identity. All reports are anonymous.</p>

          {showNearbyHelpMessage ? (
            <p className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">
              Nearby volunteers are available to help you
            </p>
          ) : null}

          <div className="mt-4 flex flex-wrap gap-3">
            <button
              onClick={handleVolunteerConnect}
              className="rounded-full bg-emerald-600 px-5 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 hover:scale-105"
            >
              Connect to Volunteer
            </button>
            <button
              onClick={() => setShowNearbyHelpMessage(true)}
              className="rounded-full bg-white px-5 py-2 text-sm font-semibold text-emerald-700 shadow-sm transition hover:bg-emerald-50"
            >
              Show nearby help
            </button>
          </div>

          {showVolunteerPreview ? (
            <div className="mt-4 grid gap-3 md:grid-cols-3">
              {nearbyVolunteers.map((volunteer) => (
                <div key={volunteer.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-3 shadow-sm">
                  <p className="text-sm font-bold text-slate-800">{volunteer.name}</p>
                  <p className="text-xs font-semibold text-slate-500">{volunteer.role}</p>
                  <p className="mt-1 text-xs text-slate-600">{volunteer.distance}</p>
                  <span className="mt-2 inline-flex rounded-full bg-emerald-100 px-2 py-1 text-xs font-semibold text-emerald-800">
                    {volunteer.status}
                  </span>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </Card>

      <section className="grid gap-4 md:grid-cols-3">
        {supportCards.map((item) => (
          <Card
            key={item.title}
            title={item.title}
            icon={item.icon}
            description={item.text}
            onClick={() => openModal(item.title)}
            className="cursor-pointer"
          />
        ))}
      </section>

      <InfoModal
        isOpen={isPeriodOpen}
        onClose={() => setIsPeriodOpen(false)}
        icon="🌸"
        title="Period Care Guide"
        subtitle="Take care of your body with comfort and confidence"
        sections={periodSections}
        supportMessage="💜 Your body is powerful. Be gentle with yourself."
        onTalkToAi={scrollToVoiceChat}
      />

      <InfoModal
        isOpen={isPregnancyOpen}
        onClose={() => setIsPregnancyOpen(false)}
        icon="🤰"
        title="Pregnancy Care Guide"
        subtitle="Healthy habits for you and your baby"
        sections={pregnancySections}
        supportMessage="💜 You are nurturing life. Take care of yourself with love."
        onTalkToAi={scrollToVoiceChat}
      />

      <InfoModal
        isOpen={isMentalOpen}
        onClose={() => setIsMentalOpen(false)}
        icon="🧠"
        title="Emotional & Mental Care"
        subtitle="It's okay to feel. You're not alone."
        sections={mentalSections}
        supportMessage="💜 You are stronger than you think. It's okay to ask for help."
        onTalkToAi={scrollToVoiceChat}
      />
    </div>
  );
}

export default Health;