/**
 * Comprehensive Acceptance Test Battery for AuraLiving Ask AI
 * Verifies all 18 customer queries + multi-turn transitions + regressions
 */

const assert = require("assert");

const BASE_URL = "http://127.0.0.1:5000/api/tools/ai/chat";

async function queryAi(message, { sessionId, history = [] } = {}) {
  const res = await fetch(BASE_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, sessionId, history })
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: ${await res.text()}`);
  }
  return await res.json();
}

async function runAcceptanceTests() {
  console.log("==========================================================");
  console.log("   AuraLiving Ask AI: 18 Acceptance Tests & Regressions   ");
  console.log("==========================================================\n");

  let passed = 0;
  let total = 0;

  async function test(name, fn) {
    total++;
    try {
      await fn();
      console.log(`[PASS] Test ${total}: ${name}`);
      passed++;
    } catch (err) {
      console.error(`[FAIL] Test ${total}: ${name}`);
      console.error(`       Error: ${err.message}`);
    }
  }

  // --- Test 1 ---
  await test("1. 'Which developer has the highest number of projects on your website?'", async () => {
    const res = await queryAi("Which developer has the highest number of projects on your website?");
    assert.strictEqual(res.success, true);
    assert.ok(res.summary.includes("Godrej Properties") || (res.points && res.points.some(p => p.includes("Godrej Properties"))), "Summary must identify Godrej Properties");
    assert.ok(res.summary.includes("90") || (res.points && res.points.some(p => p.includes("90"))), "Must state 90 projects");
    assert.strictEqual(res.cards.length, 0, "Pure developer ranking query must have 0 property cards");
  });

  // --- Test 2 ---
  await test("2. 'Who has the largest portfolio on your website?'", async () => {
    const res = await queryAi("Who has the largest portfolio on your website?");
    assert.strictEqual(res.success, true);
    assert.ok(res.summary.includes("Godrej Properties"), "Must identify Godrej Properties");
    assert.strictEqual(res.cards.length, 0, "Must have 0 cards");
  });

  // --- Test 3 ---
  await test("3. 'Which developer has the most projects in Bangalore?'", async () => {
    const res = await queryAi("Which developer has the most projects in Bangalore?");
    assert.strictEqual(res.success, true);
    assert.ok(res.title.includes("Bangalore"), "Title must reference Bangalore");
    assert.ok(res.summary.includes("DS Max") || res.summary.includes("Prestige") || (res.points && res.points.some(p => p.includes("DS Max"))), "Must identify DS Max or Prestige");
    assert.strictEqual(res.cards.length, 0, "Must have 0 cards");
  });

  // --- Test 4 ---
  await test("4. 'Give me the top 10 developers by project count.'", async () => {
    const res = await queryAi("Give me the top 10 developers by project count.");
    assert.strictEqual(res.success, true);
    const pointCount = res.sections && res.sections[0]?.points ? res.sections[0].points.length : res.points.length;
    assert.ok(pointCount >= 7, "Must rank at least 7-10 developers");
    assert.strictEqual(res.cards.length, 0, "Must have 0 cards");
  });

  // --- Test 5 ---
  await test("5. 'How many projects does Godrej Properties have?'", async () => {
    const res = await queryAi("How many projects does Godrej Properties have?");
    assert.strictEqual(res.success, true);
    assert.ok(res.summary.includes("90"), "Must state exact count of 90 projects");
    assert.ok(res.summary.includes("Godrej Properties"), "Must name Godrej Properties");
    assert.strictEqual(res.cards.length, 0, "Must have 0 cards");
  });

  // --- Test 6 ---
  await test("6. 'Which city has the highest number of projects?'", async () => {
    const res = await queryAi("Which city has the highest number of projects?");
    assert.strictEqual(res.success, true);
    assert.ok(res.summary.includes("Mumbai"), "Must identify Mumbai");
    assert.ok(res.summary.includes("2,771") || res.summary.includes("2771"), "Must report 2,771 projects");
    assert.strictEqual(res.cards.length, 0, "Must have 0 cards");
  });

  // --- Test 7 ---
  await test("7. 'How many ready-to-move properties are available in Pune?'", async () => {
    const res = await queryAi("How many ready-to-move properties are available in Pune?");
    assert.strictEqual(res.success, true);
    assert.ok(res.summary.includes("Pune"), "Must mention Pune");
    assert.ok(res.summary.includes("442") || (res.points && res.points.some(p => p.includes("442"))), "Must state 442 ready-to-move residences");
    assert.strictEqual(res.cards.length, 0, "Must have 0 cards");
  });

  // --- Test 8 ---
  await test("8. 'Which is the cheapest property on your entire website in India?'", async () => {
    const res = await queryAi("Which is the cheapest property on your entire website in India?");
    assert.strictEqual(res.success, true);
    assert.ok(res.summary.includes("Shree Ganesh Residency"), "Must identify Shree Ganesh Residency");
    assert.ok(res.summary.includes("9.88") || res.summary.includes("9.88 Lakh"), "Must state 9.88 Lakhs");
    assert.ok(res.cards.length > 0, "Cheapest property search must include cards");
    assert.strictEqual(res.cards[0].name, "Shree Ganesh Residency");
  });

  // --- Test 9 ---
  await test("9. 'Show me the ten cheapest 2 BHK properties in India.'", async () => {
    const res = await queryAi("Show me the ten cheapest 2 BHK properties in India.");
    assert.strictEqual(res.success, true);
    assert.strictEqual(res.cards.length, 10, "Must return exactly 10 cards");
    assert.strictEqual(res.cards[0].name, "Dorabjee Heights");
    assert.ok(res.cards[0].price.includes("10.83") || res.cards[0].priceNumeric === 1083000);
  });

  // --- Test 10 ---
  await test("10. 'Which apartment offers the largest carpet area under 50 lakh?'", async () => {
    const res = await queryAi("Which apartment offers the largest carpet area under 50 lakh?");
    assert.strictEqual(res.success, true);
    assert.ok(res.cards.length > 0, "Must return matching cards");
    assert.ok(res.cards[0].priceNumeric <= 5000000, "Price must be <= 50 Lakhs");
  });

  // --- Test 11 ---
  await test("11. 'Compare Godrej and Lodha based on their project counts.'", async () => {
    const res = await queryAi("Compare Godrej and Lodha based on their project counts.");
    assert.strictEqual(res.success, true);
    assert.ok(res.comparisonTable, "Must provide comparison table");
    assert.ok(res.summary.includes("90"), "Must state Godrej count (90)");
    assert.ok(res.summary.includes("58") || res.summary.includes("59"), "Must state Lodha count (58 or 59)");
    assert.strictEqual(res.cards.length, 0, "Must have 0 cards");
  });

  // --- Test 12 ---
  await test("12. 'Compare Lodha Upper Thane and Wadhwa Wise City.'", async () => {
    const res = await queryAi("Compare Lodha Upper Thane and Wadhwa Wise City.");
    assert.strictEqual(res.success, true);
    assert.ok(res.comparisonTable, "Must provide comparison table");
    assert.strictEqual(res.cards.length, 2, "Must return the 2 compared projects");
  });

  // --- Test 13 ---
  await test("13. 'What is RERA?'", async () => {
    const res = await queryAi("What is RERA?");
    assert.strictEqual(res.success, true);
    assert.ok(res.title.includes("RERA"), "Title must contain RERA");
    assert.ok(res.summary.includes("Real Estate"), "Summary must define RERA");
    assert.strictEqual(res.cards.length, 0, "Educational query must have 0 cards");
  });

  // --- Test 14 ---
  await test("14. 'What is the difference between carpet area and built-up area?'", async () => {
    const res = await queryAi("What is the difference between carpet area and built-up area?");
    assert.strictEqual(res.success, true);
    assert.ok(res.summary.includes("Carpet area is the net usable"), "Must define carpet area");
    assert.strictEqual(res.cards.length, 0, "Educational query must have 0 cards");
  });

  // --- Test 15 ---
  await test("15. 'Hello, what can you help me with?'", async () => {
    const res = await queryAi("Hello, what can you help me with?");
    assert.strictEqual(res.success, true);
    assert.ok(res.title.includes("Welcome"), "Must welcome customer");
    assert.strictEqual(res.cards.length, 0, "Greeting must have 0 cards");
  });

  // --- Test 16 ---
  await test("16. 'Show me properties near a metro station with a children's play area.'", async () => {
    const res = await queryAi("Show me properties near a metro station with a children's play area.");
    assert.strictEqual(res.success, true);
    assert.ok(res.cards.length > 0, "Must return properties matching amenities");
  });

  // --- Test 17 ---
  await test("17. 'Calculate EMI for a 40 lakh loan at 8.5% for 20 years.'", async () => {
    const res = await queryAi("Calculate EMI for a 40 lakh loan at 8.5% for 20 years.");
    assert.strictEqual(res.success, true);
    assert.ok(res.calculation, "Must return calculation payload");
    assert.strictEqual(res.calculation.principal, 4000000);
    assert.strictEqual(res.calculation.tenureYears, 20);
    assert.strictEqual(res.calculation.interestRate, 8.5);
    assert.ok(res.calculation.monthlyEmi > 30000 && res.calculation.monthlyEmi < 40000, "EMI should be ~34,713");
  });

  // --- Test 18 ---
  await test("18. 'Which developer has the most projects?'", async () => {
    const res = await queryAi("Which developer has the most projects?");
    assert.strictEqual(res.success, true);
    assert.ok(res.summary.includes("Godrej Properties"), "Must identify Godrej Properties");
    assert.ok(res.summary.includes("90"), "Must state 90 projects");
    assert.strictEqual(res.cards.length, 0, "Must have 0 cards");
  });

  // --- Test 19: Multi-turn Context Transitions ---
  await test("19. Multi-turn context transition: Turn 1 (most projects) -> Turn 2 ('What about Bangalore?') -> Turn 3 ('Show me its projects')", async () => {
    const sessId = `test_sess_${Date.now()}`;
    const t1 = await queryAi("Which developer has the most projects?", { sessionId: sessId });
    assert.ok(t1.summary.includes("Godrej Properties"));
    assert.strictEqual(t1.cards.length, 0);

    const t2 = await queryAi("What about Bangalore?", {
      sessionId: sessId,
      history: [
        { role: "user", text: "Which developer has the most projects?" },
        { role: "model", text: t1.summary }
      ]
    });
    assert.ok(t2.title.includes("Bangalore"), "Turn 2 title must update city to Bangalore");
    assert.ok(t2.summary.includes("DS Max") || t2.summary.includes("Prestige"), "Turn 2 must identify Bangalore top developer");
    assert.strictEqual(t2.cards.length, 0, "Turn 2 must still have 0 cards");

    const t3 = await queryAi("Show me its projects", {
      sessionId: sessId,
      history: [
        { role: "user", text: "What about Bangalore?" },
        { role: "model", text: t2.summary }
      ]
    });
    assert.ok(t3.cards.length > 0, "Turn 3 must retrieve projects for the developer");
  });

  // --- Test 20: Context Bleeding Prevention ---
  await test("20. Context bleeding prevention: Turn 1 (Cheapest in India) -> Turn 2 ('Which developer has the highest number of projects?')", async () => {
    const sessId = `test_sess_bleed_${Date.now()}`;
    const t1 = await queryAi("Which is the cheapest property on your entire website in India?", { sessionId: sessId });
    assert.ok(t1.summary.includes("Shree Ganesh Residency"));
    assert.ok(t1.cards.length > 0);

    // Turn 2 is an independent developer statistics question: must NOT inherit cheapest filters!
    const t2 = await queryAi("Which developer has the highest number of projects on your website?", {
      sessionId: sessId,
      history: [
        { role: "user", text: "Which is the cheapest property on your entire website in India?" },
        { role: "model", text: t1.summary }
      ]
    });
    assert.ok(t2.summary.includes("Godrej Properties"), "Must identify Godrej Properties");
    assert.ok(t2.summary.includes("90"), "Must state 90 projects");
    assert.strictEqual(t2.cards.length, 0, "Must NOT inherit property cards from previous turn!");
  });

  // --- Test 21: Clean Formatting Checks ---
  await test("21. Clean formatting: No raw markdown symbols (**bold**, ###), no '₹On Request', no duplicate city strings", async () => {
    const res = await queryAi("Tell me about Shree Ganesh Residency");
    const jsonStr = JSON.stringify(res);
    assert.ok(!jsonStr.includes("**"), "Must have 0 bold asterisks in output");
    assert.ok(!jsonStr.includes("###"), "Must have 0 markdown heading hashes in output");
    assert.ok(!jsonStr.includes("₹On Request"), "Must never output '₹On Request'");
    assert.ok(!jsonStr.includes("Kolkata, Kolkata"), "Must never output duplicate city strings");
  });

  console.log(`\nFinal Test Results: ${passed} / ${total} tests passed (${Math.round((passed / total) * 100)}%).`);
  if (passed === total) {
    console.log("🎉 ALL ACCEPTANCE TESTS AND REGRESSIONS PASSED SUCCESSFULLY!");
  } else {
    process.exit(1);
  }
}

runAcceptanceTests().catch(err => {
  console.error("Test execution fatal error:", err);
  process.exit(1);
});
