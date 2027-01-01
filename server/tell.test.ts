import { describe as group, expect, it } from "vitest";
import { understand, type TellChange } from "@shared/tell";

const YES: [string, TellChange][] = [
  ["I learned React", { kind: "skills", skills: ["React"] }],
  ["i've learnt python and docker.", { kind: "skills", skills: ["Python", "Docker"] }],
  ["add Figma to my CV", { kind: "skills", skills: ["Figma"] }],
  ["I know tally prime", { kind: "skills", skills: ["Tally"] }],
  ["I learned Turnitin", { kind: "skills", skills: ["Turnitin"] }],
  ["only Kochi", { kind: "places", cities: ["Kochi"], states: [], add: false }],
  ["Hexa, only cochin please", { kind: "places", cities: ["Kochi"], states: [], add: false }],
  ["also Bangalore and Chennai", { kind: "places", cities: ["Bengaluru", "Chennai"], states: [], add: true }],
  ["I want jobs in Kerala", { kind: "places", cities: [], states: ["Kerala"], add: false }],
  ["only data analyst jobs", { kind: "roles", roles: ["Data Analyst"], add: false }],
  ["also look for Software Tester roles", { kind: "roles", roles: ["Software Tester"], add: true }],
  ["stop today", { kind: "quiet" }],
  ["don't send anything today", { kind: "quiet" }],
  ["stop", { kind: "pause" }],
  ["Pause all sending.", { kind: "pause" }],
  ["start again", { kind: "start" }],
  ["my notice is 30 days", { kind: "detail", id: "noticePeriod", value: "30 days" }],
  ["notice period is two months", { kind: "detail", id: "noticePeriod", value: "60 days" }],
  ["I can join immediately", { kind: "detail", id: "noticePeriod", value: "Immediately" }],
  ["my expected salary is 6 lpa", { kind: "detail", id: "expectedCtc", value: "6 LPA" }],
  ["I earn 4.5 lakhs", { kind: "detail", id: "currentCtc", value: "4.5 LPA" }],
  ["my phone number is 98470 12345", { kind: "detail", id: "phone", value: "9847012345" }],
  ["I moved to Kochi", { kind: "detail", id: "city", value: "Kochi" }],
  ["new job at ABC", { kind: "job", company: "ABC", role: "", start: "", left: false }],
  ["I got a new job as Accountant at ABC Traders", { kind: "job", company: "ABC Traders", role: "Accountant", start: "", left: false }],
  ["I joined Infosys as a tester", { kind: "job", company: "Infosys", role: "tester", start: "", left: false }],
  ["don't apply to Byju's", { kind: "avoid", company: "Byju's" }],
  ["send from 9 to 6", { kind: "hours", startTime: "09:00", endTime: "18:00" }],
  ["8am to 11:30am", { kind: "hours", startTime: "08:00", endTime: "11:30" }],
  ["mornings only", { kind: "hours", startTime: "08:00", endTime: "11:00" }],
  ["weekdays only", { kind: "days", weekdaysOnly: true }],
];

const ASKS = [
  "", "React", "Kochi", "don't stop", "never stop sending", "I don't know React", "I didn't learn Python", "not only Kochi", "I hate Kochi", "only Paris",
  "only Kochi and Paris", "I learned a lot", "I learned how to manage a team of people", "my notice changed", "my notice is 400 days", "my salary is good",
  "my phone is 12345", "new job in Kochi", "I left my job at ABC", "stop sending to everyone except Acme", "my expected pay is high", "asdf qwer", "delete everything",
  "send from 6 pm to 9 am", "stop applying to Kochi jobs", "I have a headache", "add something nice", "don't apply to it", "I no longer want a new job at ABC",
];

group("Tell Hexa", () => {
  it.each(YES)("understands: %s", (text, change) => expect(understand(text)).toEqual({ change }));
  it.each(ASKS)("asks back and proposes nothing: %s", text => expect(understand(text)).toHaveProperty("ask"));
  it.each(["How do I prepare for an interview?", "what should I learn next", "can you stop today?", "should I learn React"])("leaves questions to the assistant: %s", text =>
    expect(understand(text)).toEqual({ question: true }));
});
