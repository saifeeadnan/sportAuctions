// Backfills the REAL Dec 16, 2026 IPL 2027 mini-auction results into the
// mock "IPL 2027 Mini Auction" — see docs plan
// (C:\Users\adnan\.claude\plans\i-want-to-build-snazzy-noodle.md, Phase 1).
//
// Sources, cross-verified against each other:
//   - The OFFICIAL iplt20.com ranked "sold" list (68 rows: name, team, role,
//     capped/uncapped, base price, winning bid) — authoritative for every
//     sold player's team/price/tier.
//   - ESPNcricinfo's and Cricbuzz's real-time live blogs — used for the real
//     unsold list (cross-checked between the two) and chronological color,
//     and (Cricbuzz's per-player "Auction Trail") the complete real
//     bid-by-bid history for the 10 most expensive buys.
//
// Deliberately NOT exhaustive: our open pool has 281 registered players, but
// the live blogs only individually covered the 68 sold + a subset of
// unsold players. Every OPEN_POOL_PLAYERS entry NOT in either list below is
// left untouched (still AVAILABLE) — we have no real evidence either way
// for them, and guessing would violate this project's zero-invented-data
// rule. `order` is left null throughout: getting chronological order exactly
// right needs a dedicated, careful re-read of the blogs, deferred to when
// the replay view (Phase 2) actually needs it, rather than risking errors
// here as a side effect of the main resolution task.
//
// Idempotent-ish in intent but not re-runnable as-is: backfillHistoricalSale/
// backfillHistoricalUnsold both require AVAILABLE as their starting status,
// so a second run safely no-ops (skips) anything already resolved rather
// than erroring the whole script, logging what it skipped.
import "dotenv/config";
import { PrismaClient } from "../app/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { backfillHistoricalSale, backfillHistoricalUnsold } from "../lib/services/bidding.service";
import { TEAMS } from "./mock-ipl-data";

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

// Team code (as used in the live blogs / official site) -> our team slug.
export const TEAM_CODE_TO_SLUG: Record<string, string> = {
  MI: "mi",
  CSK: "csk",
  RCB: "rcb",
  KKR: "kkr",
  DC: "dc",
  PBKS: "pbks",
  RR: "rr",
  SRH: "srh",
  LSG: "lsg",
  GT: "gt",
};

/** All 68 real sold players — name (exact spelling as it appears in our
 * OPEN_POOL_PLAYERS), team code, winning bid in lakh. Source: the official
 * iplt20.com ranked sold list (16 Dec 2026). */
export const REAL_SOLD_RESULTS: { name: string; team: string; priceLakh: number }[] = [
  { name: "Matheesha Pathirana", team: "MI", priceLakh: 2800 },
  { name: "Sonny Baker", team: "DC", priceLakh: 2400 },
  { name: "Siddharth Joon", team: "LSG", priceLakh: 1975 },
  { name: "Balipaudi Yeswanth", team: "SRH", priceLakh: 1525 },
  { name: "Nahid Rana", team: "RR", priceLakh: 1500 },
  { name: "Ben Stokes", team: "KKR", priceLakh: 1400 },
  { name: "Dan Lawrence", team: "KKR", priceLakh: 900 },
  { name: "James Coles", team: "RR", priceLakh: 720 },
  { name: "Uday Saharan", team: "LSG", priceLakh: 640 },
  { name: "Nehal Wadhera", team: "KKR", priceLakh: 600 },
  { name: "Trent Boult", team: "PBKS", priceLakh: 520 },
  { name: "Samant Jakhar", team: "CSK", priceLakh: 520 },
  { name: "Paul Walter", team: "DC", priceLakh: 520 },
  { name: "Mahli Beardman", team: "DC", priceLakh: 440 },
  { name: "Deepak Chahar", team: "LSG", priceLakh: 400 },
  { name: "Shai Hope", team: "SRH", priceLakh: 380 },
  { name: "Akash Deep", team: "PBKS", priceLakh: 320 },
  { name: "Tushar Deshpande", team: "CSK", priceLakh: 320 },
  { name: "Avesh Khan", team: "CSK", priceLakh: 320 },
  { name: "Anrich Nortje", team: "GT", priceLakh: 320 },
  { name: "Ravi Singh", team: "SRH", priceLakh: 320 },
  { name: "Abishek Porel", team: "SRH", priceLakh: 300 },
  { name: "Vikalp Tiwari", team: "RR", priceLakh: 260 },
  { name: "Tom Curran", team: "RCB", priceLakh: 200 },
  { name: "Shimron Hetmyer", team: "SRH", priceLakh: 200 },
  { name: "Spencer Johnson", team: "LSG", priceLakh: 200 },
  { name: "Rachin Ravindra", team: "SRH", priceLakh: 200 },
  { name: "Nathan Smith", team: "CSK", priceLakh: 200 },
  { name: "Shahrukh Khan", team: "RCB", priceLakh: 160 },
  { name: "Richard Gleeson", team: "PBKS", priceLakh: 150 },
  { name: "Dushmantha Chameera", team: "LSG", priceLakh: 100 },
  { name: "Nikhil Chaudhary", team: "PBKS", priceLakh: 100 },
  { name: "Sukhdeep Singh Bajwa", team: "DC", priceLakh: 100 },
  { name: "Jaydev Unadkat", team: "DC", priceLakh: 100 },
  { name: "Tejasvi Dahiya", team: "PBKS", priceLakh: 80 },
  { name: "Shamar Joseph", team: "KKR", priceLakh: 75 },
  { name: "Rahul Tripathi", team: "KKR", priceLakh: 75 },
  { name: "Kartik Chadha", team: "PBKS", priceLakh: 65 },
  { name: "Nitish Rana", team: "CSK", priceLakh: 50 },
  { name: "JJ Basson", team: "RR", priceLakh: 30 },
  { name: "Krish Bhagat", team: "MI", priceLakh: 30 },
  { name: "Ashwin Hebbar", team: "DC", priceLakh: 30 },
  { name: "Kodimela Himateja", team: "RR", priceLakh: 30 },
  { name: "Divyansh Joshi", team: "MI", priceLakh: 30 },
  { name: "Daksh Kamra", team: "CSK", priceLakh: 30 },
  { name: "Aman Khan", team: "PBKS", priceLakh: 30 },
  { name: "Md Kounain Quraishi", team: "GT", priceLakh: 30 },
  { name: "Manvanth Kumar", team: "RCB", priceLakh: 30 },
  { name: "Pratyush Kumar", team: "RCB", priceLakh: 30 },
  { name: "Rahul Kumar", team: "MI", priceLakh: 30 },
  { name: "Raj Limbani", team: "LSG", priceLakh: 30 },
  { name: "Pukhraj Mann", team: "RR", priceLakh: 30 },
  { name: "Sahil Parakh", team: "DC", priceLakh: 30 },
  { name: "Sairaj Patil", team: "KKR", priceLakh: 30 },
  { name: "SDNV Prasad", team: "MI", priceLakh: 30 },
  { name: "Rohan Rana", team: "LSG", priceLakh: 30 },
  { name: "Yash Rathod", team: "GT", priceLakh: 30 },
  { name: "Badal Rawat", team: "RCB", priceLakh: 30 },
  { name: "Vivek Shelar", team: "DC", priceLakh: 30 },
  { name: "Abhilash Shetty", team: "SRH", priceLakh: 30 },
  { name: "Emanjot Singh Chahal", team: "LSG", priceLakh: 30 },
  { name: "Aryaman Singh", team: "DC", priceLakh: 30 },
  { name: "Navpreet Singh", team: "MI", priceLakh: 30 },
  { name: "Yudhvir Singh", team: "KKR", priceLakh: 30 },
  { name: "Jhathavedh Subramanyan", team: "MI", priceLakh: 30 },
  { name: "Onkar Tarmale", team: "KKR", priceLakh: 30 },
  { name: "Prashant Veer", team: "CSK", priceLakh: 30 },
  { name: "Kartik Yadav", team: "MI", priceLakh: 30 },
];

/** Real unsold players — cross-checked between ESPNcricinfo's and
 * Cricbuzz's live blogs, every re-entry resolved to its FINAL outcome, and
 * every name verified to exist in our OPEN_POOL_PLAYERS under this exact
 * spelling. A real, reported finding: our blog coverage does not account
 * for every one of the 281 registered players, so this list is real but
 * not exhaustive — everyone else stays AVAILABLE. */
export const REAL_UNSOLD_PLAYERS: string[] = [
  "Devon Conway",
  "Mayank Agarwal",
  "Karun Nair",
  "Sineth Jayawardena",
  "Dian Forrester",
  "Deepak Hooda",
  "Shamar Springer",
  "Duan Jansen",
  "Connor Esterhuizen",
  "Allah Mohammad Ghazanfar",
  "Mujeeb Ur Rahman",
  "Arab Gul",
  "Maheesh Theekshana",
  "Wiaan Mulder",
  "Keemo Paul",
  "Gurdeep Singh Sodhi",
  "Kumar Kartikeya",
  "Mayank Markande",
  "Shivam Shukla",
  "Satvik Deswal",
  "Money Grewal",
  "Satyanarayana Raju",
  "Mohammed Izhar",
  "Naman Tiwari",
  "Yash Dalal",
  "Bipin Saurabh",
  "Mohammed Azharuddeen",
  "Khilan Patel",
  "M Hemanth Reddy",
  "Mahipal Lomror",
  "Himmat Singh",
  "Yash Dhull",
  "Anmolpreet Singh",
  "Arjun Rajput",
  "Ayush Vartak",
  "Safyan Patel",
  "Billy Stanlake",
  "Will O'Rourke",
  "Blessing Muzarabani",
  "Ottneil Baartman",
  "Nqobani Mokoena",
  "Mohit Rathee",
  "Rahul Bhutra",
  "Harsh Raj",
  "Shivam Mavi",
  "Umran Malik",
  "Kuldeep Sen",
  "Yash Kadam",
  "Anmol Sharma",
  "S Sooraj Varma",
  "Aaryavir Sehwhag",
  "Kwena Maphaka",
  "Aarya Desai",
  "Mangesh Yadav",
  "Riley Meredith",
];

/** Real, complete, bid-by-bid "Auction Trail" for the 10 Top Buys, exactly
 * as pasted from Cricbuzz — parsed below, not re-derived, to guarantee
 * fidelity. Each raw string is newest-bid-first (as Cricbuzz displays it);
 * parseTrail reverses it into true chronological order. */
export const TOP_10_RAW_TRAILS: Record<string, string> = {
  "Nahid Rana": `
rr RR sold ₹15 Cr
lsg LSG ₹14.75 Cr
rr RR ₹14.5 Cr
lsg LSG ₹14.25 Cr
rr RR ₹14 Cr
lsg LSG ₹13.75 Cr
rr RR ₹13.5 Cr
lsg LSG ₹13.25 Cr
rr RR ₹13 Cr
lsg LSG ₹12.75 Cr
rr RR ₹12.5 Cr
lsg LSG ₹12.25 Cr
rr RR ₹12 Cr
lsg LSG ₹11.75 Cr
rr RR ₹11.5 Cr
lsg LSG ₹11.25 Cr
rr RR ₹11 Cr
lsg LSG ₹10.75 Cr
rr RR ₹10.5 Cr
lsg LSG ₹10.25 Cr
rr RR ₹10 Cr
lsg LSG ₹9.8 Cr
rr RR ₹9.6 Cr
lsg LSG ₹9.4 Cr
rr RR ₹9.2 Cr
lsg LSG ₹9 Cr
rr RR ₹8.8 Cr
lsg LSG ₹8.6 Cr
rr RR ₹8.4 Cr
lsg LSG ₹8.2 Cr
rr RR ₹8 Cr
lsg LSG ₹7.8 Cr
rr RR ₹7.6 Cr
lsg LSG ₹7.4 Cr
rr RR ₹7.2 Cr
lsg LSG ₹7 Cr
rr RR ₹6.8 Cr
lsg LSG ₹6.6 Cr
rr RR ₹6.4 Cr
lsg LSG ₹6.2 Cr
rr RR ₹6 Cr
lsg LSG ₹5.8 Cr
rr RR ₹5.6 Cr
lsg LSG ₹5.4 Cr
gt GT ₹5.2 Cr
lsg LSG ₹5 Cr
gt GT ₹4.8 Cr
lsg LSG ₹4.6 Cr
gt GT ₹4.4 Cr
lsg LSG ₹4.2 Cr
gt GT ₹4 Cr
lsg LSG ₹3.8 Cr
gt GT ₹3.6 Cr
lsg LSG ₹3.4 Cr
gt GT ₹3.2 Cr
lsg LSG ₹3 Cr
gt GT ₹2.8 Cr
lsg LSG ₹2.6 Cr
gt GT ₹2.4 Cr
lsg LSG ₹2.2 Cr
gt GT ₹2.0 Cr`,
  "Sonny Baker": `
dc DC sold ₹24 Cr
rr RR ₹23.75 Cr
dc DC ₹23.5 Cr
rr RR ₹23.25 Cr
dc DC ₹23 Cr
rr RR ₹22.75 Cr
dc DC ₹22.5 Cr
rr RR ₹22.25 Cr
dc DC ₹22 Cr
rr RR ₹21.75 Cr
dc DC ₹21.5 Cr
rr RR ₹21.25 Cr
dc DC ₹21 Cr
rr RR ₹20.75 Cr
dc DC ₹20.5 Cr
rr RR ₹20.25 Cr
dc DC ₹20 Cr
lsg LSG ₹19.75 Cr
dc DC ₹19.5 Cr
lsg LSG ₹19.25 Cr
dc DC ₹19 Cr
lsg LSG ₹18.75 Cr
dc DC ₹18.5 Cr
lsg LSG ₹18.25 Cr
dc DC ₹18 Cr
lsg LSG ₹17.75 Cr
dc DC ₹17.5 Cr
lsg LSG ₹17.25 Cr
dc DC ₹17 Cr
lsg LSG ₹16.75 Cr
dc DC ₹16.5 Cr
lsg LSG ₹16.25 Cr
dc DC ₹16 Cr
lsg LSG ₹15.75 Cr
dc DC ₹15.5 Cr
lsg LSG ₹15.25 Cr
dc DC ₹15 Cr
lsg LSG ₹14.75 Cr
dc DC ₹14.5 Cr
lsg LSG ₹14.25 Cr
dc DC ₹14 Cr
lsg LSG ₹13.75 Cr
dc DC ₹13.5 Cr
lsg LSG ₹13.25 Cr
dc DC ₹13 Cr
lsg LSG ₹12.75 Cr
dc DC ₹12.5 Cr
lsg LSG ₹12.25 Cr
dc DC ₹12 Cr
lsg LSG ₹11.75 Cr
dc DC ₹11.5 Cr
lsg LSG ₹11.25 Cr
dc DC ₹11 Cr
lsg LSG ₹10.75 Cr
dc DC ₹10.5 Cr
lsg LSG ₹10.25 Cr
dc DC ₹10 Cr
lsg LSG ₹9.8 Cr
dc DC ₹9.6 Cr
lsg LSG ₹9.4 Cr
dc DC ₹9.2 Cr
lsg LSG ₹9 Cr
dc DC ₹8.8 Cr
lsg LSG ₹8.6 Cr
dc DC ₹8.4 Cr
lsg LSG ₹8.2 Cr
dc DC ₹8 Cr
lsg LSG ₹7.8 Cr
dc DC ₹7.6 Cr
lsg LSG ₹7.4 Cr
dc DC ₹7.2 Cr
lsg LSG ₹7 Cr
dc DC ₹6.8 Cr
lsg LSG ₹6.6 Cr
dc DC ₹6.4 Cr
lsg LSG ₹6.2 Cr
dc DC ₹6 Cr
lsg LSG ₹5.8 Cr
dc DC ₹5.6 Cr
lsg LSG ₹5.4 Cr
dc DC ₹5.2 Cr
lsg LSG ₹5 Cr
dc DC ₹4.8 Cr
lsg LSG ₹4.6 Cr
dc DC ₹4.4 Cr
lsg LSG ₹4.2 Cr
dc DC ₹4 Cr
lsg LSG ₹3.8 Cr
dc DC ₹3.6 Cr
lsg LSG ₹3.4 Cr
dc DC ₹3.2 Cr
lsg LSG ₹3 Cr
dc DC ₹2.8 Cr
lsg LSG ₹2.6 Cr
dc DC ₹2.4 Cr
lsg LSG ₹2.2 Cr
dc DC ₹2 Cr`,
  "Balipaudi Yeswanth": `
srh SRH sold ₹15.25 Cr
kkr KKR ₹15 Cr
srh SRH ₹14.75 Cr
kkr KKR ₹14.5 Cr
srh SRH ₹14.25 Cr
kkr KKR ₹14 Cr
srh SRH ₹13.75 Cr
kkr KKR ₹13.5 Cr
srh SRH ₹13.25 Cr
kkr KKR ₹13 Cr
srh SRH ₹12.75 Cr
kkr KKR ₹12.5 Cr
srh SRH ₹12.25 Cr
kkr KKR ₹12 Cr
srh SRH ₹11.75 Cr
kkr KKR ₹11.5 Cr
srh SRH ₹11.25 Cr
kkr KKR ₹11 Cr
srh SRH ₹10.75 Cr
kkr KKR ₹10.5 Cr
srh SRH ₹10.25 Cr
kkr KKR ₹10 Cr
srh SRH ₹9.8 Cr
kkr KKR ₹9.6 Cr
srh SRH ₹9.4 Cr
kkr KKR ₹9.2 Cr
srh SRH ₹9 Cr
kkr KKR ₹8.8 Cr
srh SRH ₹8.6 Cr
kkr KKR ₹8.4 Cr
srh SRH ₹8.2 Cr
kkr KKR ₹8 Cr
srh SRH ₹7.8 Cr
kkr KKR ₹7.6 Cr
srh SRH ₹7.4 Cr
kkr KKR ₹7.2 Cr
srh SRH ₹7 Cr
kkr KKR ₹6.8 Cr
srh SRH ₹6.6 Cr
kkr KKR ₹6.4 Cr
srh SRH ₹6.2 Cr
kkr KKR ₹6 Cr
srh SRH ₹5.8 Cr
kkr KKR ₹5.6 Cr
srh SRH ₹5.4 Cr
kkr KKR ₹5.2 Cr
pbks PBKS ₹5 Cr
kkr KKR ₹4.8 Cr
pbks PBKS ₹4.6 Cr
kkr KKR ₹4.4 Cr
pbks PBKS ₹4.2 Cr
kkr KKR ₹4 Cr
pbks PBKS ₹3.8 Cr
rcb RCB ₹3.6 Cr
pbks PBKS ₹3.4 Cr
rcb RCB ₹3.2 Cr
pbks PBKS ₹3 Cr
rcb RCB ₹2.8 Cr
pbks PBKS ₹2.6 Cr
rcb RCB ₹2.4 Cr
pbks PBKS ₹2.2 Cr
rcb RCB ₹2 Cr
pbks PBKS ₹1.9 Cr
rcb RCB ₹1.8 Cr
pbks PBKS ₹1.7 Cr
rcb RCB ₹1.6 Cr
pbks PBKS ₹1.5 Cr
rcb RCB ₹1.4 Cr
pbks PBKS ₹1.3 Cr
rcb RCB ₹1.2 Cr
pbks PBKS ₹1.1 Cr
rcb RCB ₹1 Cr
pbks PBKS ₹95 L
rcb RCB ₹90 L
pbks PBKS ₹85 L
rcb RCB ₹80 L
pbks PBKS ₹75 L
rcb RCB ₹70 L
pbks PBKS ₹65 L
rcb RCB ₹60 L
pbks PBKS ₹55 L
rcb RCB ₹50 L
pbks PBKS ₹45 L
rcb RCB ₹40 L
pbks PBKS ₹35 L
rcb RCB ₹30 L`,
  "Siddharth Joon": `
lsg LSG sold ₹19.75 Cr
dc DC ₹19.5 Cr
lsg LSG ₹19.25 Cr
dc DC ₹19 Cr
lsg LSG ₹18.75 Cr
dc DC ₹18.5 Cr
lsg LSG ₹18.25 Cr
dc DC ₹18 Cr
lsg LSG ₹17.75 Cr
dc DC ₹17.5 Cr
lsg LSG ₹17.25 Cr
dc DC ₹17 Cr
lsg LSG ₹16.75 Cr
dc DC ₹16.5 Cr
lsg LSG ₹16.25 Cr
dc DC ₹16 Cr
lsg LSG ₹15.75 Cr
dc DC ₹15.5 Cr
lsg LSG ₹15.25 Cr
dc DC ₹15 Cr
lsg LSG ₹14.75 Cr
dc DC ₹14.5 Cr
lsg LSG ₹14.25 Cr
dc DC ₹14 Cr
lsg LSG ₹13.75 Cr
dc DC ₹13.5 Cr
lsg LSG ₹13.25 Cr
dc DC ₹13 Cr
lsg LSG ₹12.75 Cr
dc DC ₹12.5 Cr
lsg LSG ₹12.25 Cr
dc DC ₹12 Cr
lsg LSG ₹11.75 Cr
dc DC ₹11.5 Cr
lsg LSG ₹11.25 Cr
dc DC ₹11 Cr
lsg LSG ₹10.75 Cr
dc DC ₹10.5 Cr
lsg LSG ₹10.25 Cr
dc DC ₹10 Cr
lsg LSG ₹9.8 Cr
dc DC ₹9.6 Cr
lsg LSG ₹9.4 Cr
dc DC ₹9.2 Cr
lsg LSG ₹9 Cr
dc DC ₹8.8 Cr
lsg LSG ₹8.6 Cr
dc DC ₹8.4 Cr
lsg LSG ₹8.2 Cr
dc DC ₹8 Cr
lsg LSG ₹7.8 Cr
dc DC ₹7.6 Cr
lsg LSG ₹7.4 Cr
dc DC ₹7.2 Cr
lsg LSG ₹7 Cr
dc DC ₹6.8 Cr
lsg LSG ₹6.6 Cr
dc DC ₹6.4 Cr
lsg LSG ₹6.2 Cr
dc DC ₹6 Cr
lsg LSG ₹5.8 Cr
dc DC ₹5.6 Cr
lsg LSG ₹5.4 Cr
dc DC ₹5.2 Cr
lsg LSG ₹5 Cr
dc DC ₹4.8 Cr
lsg LSG ₹4.6 Cr
dc DC ₹4.4 Cr
lsg LSG ₹4.2 Cr
dc DC ₹4 Cr
lsg LSG ₹3.8 Cr
dc DC ₹3.6 Cr
lsg LSG ₹3.4 Cr
dc DC ₹3.2 Cr
lsg LSG ₹3 Cr
dc DC ₹2.8 Cr
lsg LSG ₹2.6 Cr
dc DC ₹2.4 Cr
lsg LSG ₹2.2 Cr
dc DC ₹2 Cr
lsg LSG ₹1.9 Cr
dc DC ₹1.8 Cr
lsg LSG ₹1.7 Cr
dc DC ₹1.6 Cr
lsg LSG ₹1.5 Cr
dc DC ₹1.4 Cr
lsg LSG ₹1.3 Cr
dc DC ₹1.2 Cr
lsg LSG ₹1.1 Cr
dc DC ₹1 Cr
lsg LSG ₹95 L
dc DC ₹90 L
lsg LSG ₹85 L
dc DC ₹80 L
lsg LSG ₹75 L
dc DC ₹70 L
lsg LSG ₹65 L
dc DC ₹60 L
lsg LSG ₹55 L
dc DC ₹50 L
lsg LSG ₹45 L
dc DC ₹40 L
lsg LSG ₹35 L
dc DC ₹30 L`,
  "Nehal Wadhera": `
kkr KKR sold ₹6 Cr
gt GT ₹5.8 Cr
kkr KKR ₹5.6 Cr
gt GT ₹5.4 Cr
kkr KKR ₹5.2 Cr
gt GT ₹5 Cr
kkr KKR ₹4.8 Cr
gt GT ₹4.6 Cr
kkr KKR ₹4.4 Cr
gt GT ₹4.2 Cr
kkr KKR ₹4 Cr
gt GT ₹3.8 Cr
kkr KKR ₹3.6 Cr
gt GT ₹3.4 Cr
kkr KKR ₹3.2 Cr
gt GT ₹3 Cr
kkr KKR ₹2.8 Cr
gt GT ₹2.6 Cr
kkr KKR ₹2.4 Cr
gt GT ₹2.2 Cr
kkr KKR ₹2 Cr
gt GT ₹1.9 Cr
kkr KKR ₹1.8 Cr
gt GT ₹1.7 Cr
kkr KKR ₹1.6 Cr
gt GT ₹1.5 Cr
kkr KKR ₹1.4 Cr
gt GT ₹1.3 Cr
kkr KKR ₹1.2 Cr
gt GT ₹1.1 Cr
kkr KKR ₹1 Cr
gt GT ₹95 L
kkr KKR ₹90 L
gt GT ₹85 L
kkr KKR ₹80 L
gt GT ₹75 L
kkr KKR ₹70 L
gt GT ₹65 L
kkr KKR ₹60 L
gt GT ₹55 L
kkr KKR ₹50 L
gt GT ₹45 L
kkr KKR ₹40 L
gt GT ₹35 L
kkr KKR ₹30 L`,
  "Uday Saharan": `
lsg LSG sold ₹6.4 Cr
pbks PBKS ₹6.2 Cr
lsg LSG ₹6 Cr
pbks PBKS ₹5.8 Cr
gt GT ₹5.6 Cr
pbks PBKS ₹5.4 Cr
gt GT ₹5.2 Cr
pbks PBKS ₹5 Cr
gt GT ₹4.8 Cr
pbks PBKS ₹4.6 Cr
gt GT ₹4.4 Cr
pbks PBKS ₹4.2 Cr
gt GT ₹4 Cr
pbks PBKS ₹3.8 Cr
gt GT ₹3.6 Cr
pbks PBKS ₹3.4 Cr
gt GT ₹3.2 Cr
pbks PBKS ₹3 Cr
gt GT ₹2.8 Cr
pbks PBKS ₹2.6 Cr
gt GT ₹2.4 Cr
pbks PBKS ₹2.2 Cr
gt GT ₹2 Cr
pbks PBKS ₹1.9 Cr
gt GT ₹1.8 Cr
pbks PBKS ₹1.7 Cr
gt GT ₹1.6 Cr
pbks PBKS ₹1.5 Cr
gt GT ₹1.4 Cr
pbks PBKS ₹1.3 Cr
gt GT ₹1.2 Cr
pbks PBKS ₹1.1 Cr
gt GT ₹1 Cr
pbks PBKS ₹95 L
gt GT ₹90 L
pbks PBKS ₹85 L
gt GT ₹80 L
pbks PBKS ₹75 L
gt GT ₹70 L
pbks PBKS ₹65 L
gt GT ₹60 L
pbks PBKS ₹55 L
gt GT ₹50 L
pbks PBKS ₹45 L
gt GT ₹40 L
pbks PBKS ₹35 L
gt GT ₹30 L`,
  "Matheesha Pathirana": `
mi MI sold ₹28 Cr
dc DC ₹27.75 Cr
mi MI ₹27.5 Cr
dc DC ₹27.25 Cr
mi MI ₹27 Cr
dc DC ₹26.75 Cr
mi MI ₹26.5 Cr
dc DC ₹26.25 Cr
mi MI ₹26 Cr
dc DC ₹25.75 Cr
mi MI ₹25.5 Cr
dc DC ₹25.25 Cr
mi MI ₹25 Cr
dc DC ₹24.75 Cr
mi MI ₹24.5 Cr
dc DC ₹24.25 Cr
mi MI ₹24 Cr
dc DC ₹23.75 Cr
mi MI ₹23.5 Cr
dc DC ₹23.25 Cr
mi MI ₹23 Cr
dc DC ₹22.75 Cr
mi MI ₹22.5 Cr
pbks PBKS ₹22.25 Cr
mi MI ₹22 Cr
pbks PBKS ₹21.75 Cr
mi MI ₹21.5 Cr
pbks PBKS ₹21.25 Cr
mi MI ₹21 Cr
pbks PBKS ₹20.75 Cr
mi MI ₹20.5 Cr
pbks PBKS ₹20.25 Cr
mi MI ₹20 Cr
pbks PBKS ₹19.75 Cr
mi MI ₹19.5 Cr
pbks PBKS ₹19.25 Cr
mi MI ₹19 Cr
pbks PBKS ₹18.75 Cr
mi MI ₹18.5 Cr
pbks PBKS ₹18.25 Cr
mi MI ₹18 Cr
pbks PBKS ₹17.75 Cr
mi MI ₹17.5 Cr
pbks PBKS ₹17.25 Cr
mi MI ₹17 Cr
pbks PBKS ₹16.75 Cr
mi MI ₹16.5 Cr
pbks PBKS ₹16.25 Cr
mi MI ₹16 Cr
pbks PBKS ₹15.75 Cr
mi MI ₹15.5 Cr
pbks PBKS ₹15.25 Cr
mi MI ₹15 Cr
pbks PBKS ₹14.75 Cr
mi MI ₹14.5 Cr
pbks PBKS ₹14.25 Cr
mi MI ₹14 Cr
pbks PBKS ₹13.75 Cr
mi MI ₹13.5 Cr
pbks PBKS ₹13.25 Cr
mi MI ₹13 Cr
pbks PBKS ₹12.75 Cr
mi MI ₹12.5 Cr
pbks PBKS ₹12.25 Cr
mi MI ₹12 Cr
pbks PBKS ₹11.75 Cr
mi MI ₹11.5 Cr
pbks PBKS ₹11.25 Cr
mi MI ₹11 Cr
pbks PBKS ₹10.75 Cr
mi MI ₹10.5 Cr
pbks PBKS ₹10.25 Cr
mi MI ₹10 Cr
pbks PBKS ₹9.8 Cr
mi MI ₹9.6 Cr
pbks PBKS ₹9.4 Cr
mi MI ₹9.2 Cr
pbks PBKS ₹9 Cr
mi MI ₹8.8 Cr
pbks PBKS ₹8.6 Cr
mi MI ₹8.4 Cr
pbks PBKS ₹8.2 Cr
mi MI ₹8 Cr
pbks PBKS ₹7.8 Cr
mi MI ₹7.6 Cr
pbks PBKS ₹7.4 Cr
mi MI ₹7.2 Cr
pbks PBKS ₹7 Cr
mi MI ₹6.8 Cr
pbks PBKS ₹6.6 Cr
csk CSK ₹6.4 Cr
pbks PBKS ₹6.2 Cr
csk CSK ₹6 Cr
pbks PBKS ₹5.8 Cr
csk CSK ₹5.6 Cr
pbks PBKS ₹5.4 Cr
csk CSK ₹5.2 Cr
pbks PBKS ₹5 Cr
csk CSK ₹4.8 Cr
pbks PBKS ₹4.6 Cr
csk CSK ₹4.4 Cr
pbks PBKS ₹4.2 Cr
csk CSK ₹4 Cr
pbks PBKS ₹3.8 Cr
csk CSK ₹3.6 Cr
pbks PBKS ₹3.4 Cr
csk CSK ₹3.2 Cr
pbks PBKS ₹3 Cr
csk CSK ₹2.8 Cr
pbks PBKS ₹2.6 Cr
csk CSK ₹2.4 Cr
pbks PBKS ₹2.2 Cr
csk CSK ₹2 Cr`,
  "Ben Stokes": `
kkr KKR sold ₹14 Cr
rcb RCB ₹13.75 Cr
kkr KKR ₹13.5 Cr
rcb RCB ₹13.25 Cr
kkr KKR ₹13 Cr
rcb RCB ₹12.75 Cr
kkr KKR ₹12.5 Cr
rcb RCB ₹12.25 Cr
kkr KKR ₹12 Cr
rcb RCB ₹11.75 Cr
kkr KKR ₹11.5 Cr
rcb RCB ₹11.25 Cr
kkr KKR ₹11 Cr
rcb RCB ₹10.75 Cr
kkr KKR ₹10.5 Cr
rcb RCB ₹10.25 Cr
kkr KKR ₹10 Cr
rcb RCB ₹9.8 Cr
kkr KKR ₹9.6 Cr
rcb RCB ₹9.4 Cr
kkr KKR ₹9.2 Cr
rcb RCB ₹9 Cr
kkr KKR ₹8.8 Cr
rcb RCB ₹8.6 Cr
kkr KKR ₹8.4 Cr
rcb RCB ₹8.2 Cr
kkr KKR ₹8 Cr
rcb RCB ₹7.8 Cr
kkr KKR ₹7.6 Cr
rcb RCB ₹7.4 Cr
kkr KKR ₹7.2 Cr
rcb RCB ₹7 Cr
kkr KKR ₹6.8 Cr
rcb RCB ₹6.6 Cr
kkr KKR ₹6.4 Cr
rcb RCB ₹6.2 Cr
kkr KKR ₹6 Cr
rcb RCB ₹5.8 Cr
kkr KKR ₹5.6 Cr
rcb RCB ₹5.4 Cr
kkr KKR ₹5.2 Cr
rcb RCB ₹5 Cr
kkr KKR ₹4.8 Cr
rcb RCB ₹4.6 Cr
kkr KKR ₹4.4 Cr
rcb RCB ₹4.2 Cr
kkr KKR ₹4 Cr
rcb RCB ₹3.8 Cr
kkr KKR ₹3.6 Cr
rcb RCB ₹3.4 Cr
kkr KKR ₹3.2 Cr
rcb RCB ₹3 Cr
kkr KKR ₹2.8 Cr
rcb RCB ₹2.6 Cr
kkr KKR ₹2.4 Cr
rcb RCB ₹2.2 Cr
kkr KKR ₹2 Cr`,
  "James Coles": `
rr RR sold ₹7.2 Cr
lsg LSG ₹7 Cr
rr RR ₹6.8 Cr
lsg LSG ₹6.6 Cr
rr RR ₹6.4 Cr
lsg LSG ₹6.2 Cr
rr RR ₹6 Cr
lsg LSG ₹5.8 Cr
rr RR ₹5.6 Cr
lsg LSG ₹5.4 Cr
rr RR ₹5.2 Cr
lsg LSG ₹5 Cr
rr RR ₹4.8 Cr
lsg LSG ₹4.6 Cr
rr RR ₹4.4 Cr
lsg LSG ₹4.2 Cr
rr RR ₹4 Cr
lsg LSG ₹3.8 Cr
rr RR ₹3.6 Cr
lsg LSG ₹3.4 Cr
rr RR ₹3.2 Cr
lsg LSG ₹3 Cr
rr RR ₹2.8 Cr
lsg LSG ₹2.6 Cr
rr RR ₹2.4 Cr
lsg LSG ₹2.2 Cr
rr RR ₹2 Cr
lsg LSG ₹1.9 Cr
rr RR ₹1.8 Cr
lsg LSG ₹1.7 Cr
rr RR ₹1.6 Cr
lsg LSG ₹1.5 Cr
rr RR ₹1.4 Cr
lsg LSG ₹1.3 Cr
rr RR ₹1.2 Cr
lsg LSG ₹1.1 Cr
rr RR ₹1 Cr
lsg LSG ₹95 L
rr RR ₹90 L
lsg LSG ₹85 L
rr RR ₹80 L
lsg LSG ₹75 L`,
  "Dan Lawrence": `
kkr KKR sold ₹9 Cr
csk CSK ₹8.8 Cr
kkr KKR ₹8.6 Cr
csk CSK ₹8.4 Cr
kkr KKR ₹8.2 Cr
csk CSK ₹8 Cr
kkr KKR ₹7.8 Cr
csk CSK ₹7.6 Cr
kkr KKR ₹7.4 Cr
csk CSK ₹7.2 Cr
kkr KKR ₹7 Cr
csk CSK ₹6.8 Cr
kkr KKR ₹6.6 Cr
csk CSK ₹6.4 Cr
kkr KKR ₹6.2 Cr
csk CSK ₹6 Cr
kkr KKR ₹5.8 Cr
csk CSK ₹5.6 Cr
kkr KKR ₹5.4 Cr
csk CSK ₹5.2 Cr
kkr KKR ₹5 Cr
csk CSK ₹4.8 Cr
kkr KKR ₹4.6 Cr
csk CSK ₹4.4 Cr
kkr KKR ₹4.2 Cr
csk CSK ₹4 Cr
kkr KKR ₹3.8 Cr
csk CSK ₹3.6 Cr
kkr KKR ₹3.4 Cr
csk CSK ₹3.2 Cr
kkr KKR ₹3 Cr
csk CSK ₹2.8 Cr
kkr KKR ₹2.6 Cr
csk CSK ₹2.4 Cr
kkr KKR ₹2.2 Cr
csk CSK ₹2 Cr`,
};

/** "₹15 Cr" -> 1500 (lakh); "₹95 L" -> 95 (lakh). */
function parseLakh(raw: string): number {
  const crMatch = raw.match(/₹([\d.]+)\s*Cr/);
  if (crMatch) return Math.round(parseFloat(crMatch[1]) * 100);
  const lMatch = raw.match(/₹([\d.]+)\s*L/);
  if (lMatch) return Math.round(parseFloat(lMatch[1]));
  throw new Error(`Could not parse amount from "${raw}"`);
}

/** Parses one raw trail (newest-bid-first, as transcribed below — one bid
 * per line, e.g. "rr RR sold ₹15 Cr" or "lsg LSG ₹14.75 Cr") into true
 * chronological order: [{ teamCode, priceLakh }, ...], earliest first. */
export function parseTrail(raw: string): { teamCode: string; priceLakh: number }[] {
  const lines = raw
    .trim()
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const bids = lines.map((line) => ({
    teamCode: line.split(/\s+/)[1], // e.g. "rr RR sold ₹15 Cr" -> "RR"
    priceLakh: parseLakh(line),
  }));
  return bids.reverse(); // newest-first -> chronological
}

async function main() {
  const auction = await prisma.auction.findFirstOrThrow({ where: { name: "IPL 2027 Mini Auction" } });
  const admin = await prisma.user.findFirstOrThrow({ where: { isSiteAdmin: true } });

  const entries = await prisma.teamAuctionEntry.findMany({ where: { auctionId: auction.id }, include: { team: true } });
  const entryIdBySlug = new Map(TEAMS.map((t) => [t.slug, entries.find((e) => e.team.name === t.name)!.id]));

  console.log(`\n--- Applying ${REAL_SOLD_RESULTS.length} real sold results ---`);
  let soldApplied = 0;
  let soldSkipped = 0;
  for (const result of REAL_SOLD_RESULTS) {
    const auctionPlayer = await prisma.auctionPlayer.findFirst({
      where: { auctionId: auction.id, player: { name: result.name } },
    });
    if (!auctionPlayer) {
      console.warn(`  SKIP (not found in our data): ${result.name}`);
      soldSkipped++;
      continue;
    }
    if (auctionPlayer.status !== "AVAILABLE") {
      console.warn(`  SKIP (already ${auctionPlayer.status}, not re-applying): ${result.name}`);
      soldSkipped++;
      continue;
    }
    const teamEntryId = entryIdBySlug.get(TEAM_CODE_TO_SLUG[result.team]);
    if (!teamEntryId) throw new Error(`Unknown team code "${result.team}" for ${result.name}`);
    await backfillHistoricalSale(auction.id, auctionPlayer.id, teamEntryId, result.priceLakh, admin.id);
    soldApplied++;
  }
  console.log(`Sold: ${soldApplied} applied, ${soldSkipped} skipped`);

  console.log(`\n--- Applying ${REAL_UNSOLD_PLAYERS.length} real unsold results ---`);
  let unsoldApplied = 0;
  let unsoldSkipped = 0;
  for (const name of REAL_UNSOLD_PLAYERS) {
    const auctionPlayer = await prisma.auctionPlayer.findFirst({
      where: { auctionId: auction.id, player: { name } },
    });
    if (!auctionPlayer) {
      console.warn(`  SKIP (not found in our data): ${name}`);
      unsoldSkipped++;
      continue;
    }
    if (auctionPlayer.status !== "AVAILABLE") {
      console.warn(`  SKIP (already ${auctionPlayer.status}, not re-applying): ${name}`);
      unsoldSkipped++;
      continue;
    }
    await backfillHistoricalUnsold(auction.id, auctionPlayer.id, admin.id);
    unsoldApplied++;
  }
  console.log(`Unsold: ${unsoldApplied} applied, ${unsoldSkipped} skipped`);

  console.log(`\n--- Backfilling real bid-by-bid trails for the Top 10 ---`);
  for (const [name, rawTrail] of Object.entries(TOP_10_RAW_TRAILS)) {
    const auctionPlayer = await prisma.auctionPlayer.findFirst({
      where: { auctionId: auction.id, player: { name } },
    });
    if (!auctionPlayer) {
      console.warn(`  SKIP bid trail (player not found): ${name}`);
      continue;
    }
    const existingBids = await prisma.bid.count({ where: { auctionPlayerId: auctionPlayer.id } });
    if (existingBids > 0) {
      console.warn(`  SKIP bid trail (already has ${existingBids} bids): ${name}`);
      continue;
    }
    const bids = parseTrail(rawTrail);
    const baseTime = new Date("2026-12-16T00:00:00+05:30").getTime();
    await prisma.bid.createMany({
      data: bids.map((b, i) => ({
        auctionPlayerId: auctionPlayer.id,
        teamAuctionEntryId: entryIdBySlug.get(TEAM_CODE_TO_SLUG[b.teamCode])!,
        amount: b.priceLakh,
        // Spaced 1 second apart in true recorded order — Bid's own index is
        // [auctionPlayerId, createdAt], so relative order is what matters,
        // not real wall-clock time (which the blogs don't give per-bid).
        createdAt: new Date(baseTime + i * 1000),
      })),
    });
    console.log(`  ${name}: backfilled ${bids.length} real bids`);
  }

  console.log("\nDone.");
}

// Guarded so importing this file's exported constants/helpers (e.g. for
// verification scripts) doesn't also re-run the real backfill as a side effect.
import { fileURLToPath } from "node:url";
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().finally(() => prisma.$disconnect());
}
