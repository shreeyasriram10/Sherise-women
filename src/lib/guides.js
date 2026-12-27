// General information. "Go now" signs follow WHO's "Danger signs in pregnancy" (NCBI NBK304178) and CDC's Hear Her list.
export const GUIDES = [
  {
    id: "period",
    title: "Periods",
    alertTitle: "See a doctor if",
    alert: [
      "You soak through a pad every hour for several hours",
      "Pain stops you from doing normal things, even after medicine or rest",
      "Bleeding lasts more than 7 days, or happens between periods",
      "Your periods stop and you do not know why"
    ],
    sections: [
      ["What can help", ["A warm cloth or hot water bag on your stomach", "Gentle movement, such as walking or stretching", "Rest when you need it", "Noting the dates, so you know what is usual for you"]],
      ["Staying clean", ["Change your pad or cloth every 4 to 6 hours", "Wash cloth with soap and dry it fully in the sun", "Wash your hands before and after"]],
      ["Food", ["Iron-rich food such as greens, dal, dates and ragi", "Plenty of water", "Bathing, cooking and all your usual food are safe during a period"]]
    ]
  },
  {
    id: "pregnancy",
    title: "Pregnancy",
    alertTitle: "Go to a hospital now if you have",
    alert: [
      "Bleeding from the vagina, or fluid leaking",
      "Fits (convulsions)",
      "A severe headache with blurred vision",
      "High fever and feeling too weak to get out of bed",
      "Severe pain in your stomach",
      "Fast or difficult breathing",
      "Your baby moving less than usual"
    ],
    sections: [
      ["Care", ["Go to every check-up, even when you feel well", "Take iron and folic acid tablets as your health worker advises", "Ask before taking any other medicine", "Plan early how you will reach the hospital"]],
      ["Food and drink", ["Dal, eggs, milk, greens and fruit", "Clean water, and milk that has been boiled", "Less tea and coffee"]],
      ["Avoid", ["Alcohol, tobacco and smoke", "Raw or undercooked meat and eggs", "Lifting heavy things"]]
    ],
    call: "112"
  },
  {
    id: "mind",
    title: "Feelings and stress",
    alertTitle: "Talk to someone now if",
    alert: [
      "You think about hurting yourself or ending your life",
      "You feel sad or empty most of the day for two weeks or more",
      "You cannot sleep, eat or care for yourself or your baby"
    ],
    sections: [
      ["In a hard moment", ["Breathe in for 4 counts and out for 6, for a few minutes", "Put both feet on the floor and name five things you can see", "Go where another person is, if it is safe"]],
      ["Day by day", ["Tell one person you trust how you feel", "Rest when you can, and eat regularly", "Write things down only if nobody else will read them"]],
      ["After a baby", ["Feeling tearful in the first two weeks is common", "If it lasts longer or feels very heavy, tell a health worker. It can be treated, and it is not your fault"]]
    ],
    call: "14416"
  }
];
