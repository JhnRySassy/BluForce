/**
 * Pro standards quiz (P1d). The order of `options` matches the server's QUIZ_ANSWER_KEY in
 * apps/api/src/services/ProOnboardingService.ts — grading happens on the server only.
 */
export const QUIZ: { q: string; options: string[] }[] = [
  { q: "A customer asks for your personal number to book you directly next time. What do you do?", options: ["Give it — repeat customers are good", "Politely decline and keep all contact in the app", "Give it only if they tip", "Ignore the message"] },
  { q: "When should you ask the customer for the 4-digit start code?", options: ["When you arrive at their door", "When you accept the job", "After the job is finished", "Never — it’s for BLUFORCE only"] },
  { q: "You find extra work that wasn’t in the booking. What’s the right step?", options: ["Do it and charge cash", "Skip it without telling anyone", "Send an extra-work request in the app and wait for approval", "Ask the customer to rebook"] },
  { q: "You’re running 20 minutes late. What should you do?", options: ["Nothing, they’ll wait", "Message the customer in the app with a new ETA", "Cancel the job", "Call BLUFORCE support only"] },
  { q: "Which photos should you take when finishing a job?", options: ["None", "A selfie", "Only the customer’s house", "Clear after-photos of the completed work"] },
  { q: "A customer is not home 30 minutes after you arrive and isn’t answering. What do you do?", options: ["Mark them as a no-show in the app", "Leave without saying anything", "Break in to start", "Wait all day"] },
  { q: "Who sets the platform service fee shown to customers?", options: ["You", "The customer", "BLUFORCE", "The barangay"] },
  { q: "If a job is paid by GCash or card, when do you receive your earnings?", options: ["Before the job starts", "After the customer confirms the job is done", "Only at the end of the year", "The customer pays you cash too"] },
  { q: "You feel unsafe at a customer’s home. What is the first thing to do?", options: ["Leave and use the in-app safety report", "Finish the job anyway", "Argue with the customer", "Post about it online"] },
  { q: "What is a good reason to decline a job offer?", options: ["The customer’s name", "You want a bigger tip", "It’s raining lightly", "You don’t have the right tools or skills for it"] },
  { q: "Before starting electrical work, you should:", options: ["Work with the power on to test", "Ask the customer to hold the wires", "Switch off the breaker and confirm it’s off", "Use wet gloves"] },
  { q: "After an aircon cleaning, you should:", options: ["Leave the panels off", "Test the unit and check for leaks", "Turn off the main breaker", "Take the filters home"] },
  { q: "A customer offers to pay you outside the app for a discount. You:", options: ["Decline — all payments go through BLUFORCE", "Accept if it’s small", "Accept and split with them", "Ask for more"] },
  { q: "How should you dress for jobs?", options: ["Anything", "Sleepwear", "Clean clothes and your BLUFORCE ID visible", "No shirt in hot weather"] },
  { q: "What happens if you cancel accepted jobs often?", options: ["Nothing", "Your acceptance and reliability scores drop and you may be suspended", "You get more jobs", "You earn a bonus"] },
  { q: "The customer is unhappy with the work. What is the best response?", options: ["Leave immediately", "Raise your price", "Block them", "Listen, fix what you can, and let BLUFORCE help if needed"] },
  { q: "Where should you keep job-related messages?", options: ["In the BLUFORCE app chat", "Facebook Messenger", "Text messages", "Email"] },
  { q: "A customer’s pet is loose and aggressive. You:", options: ["Start work anyway", "Ask the customer to secure the pet before you begin", "Leave without telling them", "Call the police right away"] },
  { q: "What should you do with damaged parts you replaced?", options: ["Throw them on the street", "Sell them", "Show them to the customer and dispose of them properly", "Leave them inside the unit"] },
  { q: "If you accidentally damage something in the home, you should:", options: ["Tell the customer right away and report it in the app", "Hide it", "Blame the customer", "Finish quickly and leave"] },
];
