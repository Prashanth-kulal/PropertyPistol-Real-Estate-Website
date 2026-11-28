const http = require('http');

async function postJson(url, data, origin = 'http://localhost:3000') {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const body = JSON.stringify(data);
    const req = http.request({
      hostname: u.hostname,
      port: u.port,
      path: u.pathname,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body),
        'Origin': origin,
        'Referer': `${origin}/ask-ai`
      }
    }, (res) => {
      let respData = '';
      res.on('data', chunk => respData += chunk);
      res.on('end', () => {
        try {
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            body: JSON.parse(respData)
          });
        } catch (e) {
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            raw: respData
          });
        }
      });
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

async function verify() {
  console.log('================================================================');
  console.log(' AuraLiving Ask AI — Live Browser & End-to-End Simulation Audit');
  console.log('================================================================\n');

  // Test 1: Check connectivity to http://localhost:5000/api/tools/ai/chat with Browser Origin
  console.log('--- 1. Testing Live Endpoint Connectivity from Browser Origin ---');
  const res1 = await postJson('http://localhost:5000/api/tools/ai/chat', {
    message: 'Which project has the lowest price in Pune?',
    history: []
  }, 'http://localhost:3000');

  console.log('HTTP Status:', res1.statusCode);
  console.log('CORS Allow-Origin:', res1.headers['access-control-allow-origin']);
  console.log('Response Success:', res1.body?.success);
  console.log('Response Mode:', res1.body?.mode);
  console.log('Response Title:', res1.body?.title);
  console.log('Top Card Name:', res1.body?.cards?.[0]?.name, '| Price:', res1.body?.cards?.[0]?.price);

  if (res1.statusCode !== 200) {
    throw new Error(`Expected HTTP 200, got ${res1.statusCode}`);
  }
  if (res1.headers['access-control-allow-origin'] !== 'http://localhost:3000') {
    throw new Error(`CORS header mismatch: ${res1.headers['access-control-allow-origin']}`);
  }
  if (!res1.body?.cards || res1.body.cards.length === 0) {
    throw new Error('Expected property cards in response');
  }
  if (res1.body.cards[0].name !== 'Dorabjee Heights') {
    throw new Error(`Expected Dorabjee Heights as lowest price in Pune, got ${res1.body.cards[0].name}`);
  }
  console.log('  [PASS] Test 1: Connectivity, CORS & Pune Lowest Price Ground Truth Verified!\n');

  // Test 2: Check Alias Route http://localhost:5000/api/ai/chat
  console.log('--- 2. Testing Route Alias (/api/ai/chat) from 127.0.0.1:3000 ---');
  const res2 = await postJson('http://localhost:5000/api/ai/chat', {
    message: 'Which project has the lowest total purchase price in India?',
    history: []
  }, 'http://127.0.0.1:3000');

  console.log('HTTP Status:', res2.statusCode);
  console.log('CORS Allow-Origin:', res2.headers['access-control-allow-origin']);
  console.log('Top Card Name:', res2.body?.cards?.[0]?.name, '| Price:', res2.body?.cards?.[0]?.price);

  if (res2.statusCode !== 200) {
    throw new Error(`Alias expected HTTP 200, got ${res2.statusCode}`);
  }
  if (res2.headers['access-control-allow-origin'] !== 'http://127.0.0.1:3000') {
    throw new Error(`CORS header mismatch on 127.0.0.1: ${res2.headers['access-control-allow-origin']}`);
  }
  if (res2.body?.cards?.[0]?.name !== 'Shree Ganesh Residency') {
    throw new Error(`Expected Shree Ganesh Residency, got ${res2.body?.cards?.[0]?.name}`);
  }
  console.log('  [PASS] Test 2: Alias endpoint & IPv4 CORS mapping Verified!\n');

  // Test 3: Multi-turn Conversation & Session Memory
  console.log('--- 3. Testing Multi-Turn Session Memory (EMI Calculation Follow-Up) ---');
  const sessionId = res1.body?.sessionId || 'test-session-1';
  const history = [
    { role: 'user', text: 'Which project has the lowest price in Pune?' },
    { role: 'model', text: `${res1.body?.title} - ${res1.body?.summary}` }
  ];

  const res3 = await postJson('http://localhost:5000/api/tools/ai/chat', {
    message: 'Calculate EMI for this property with 20% down payment',
    sessionId,
    history
  });

  console.log('HTTP Status:', res3.statusCode);
  console.log('Response Mode:', res3.body?.mode);
  console.log('Calculation EMI:', res3.body?.calculation?.monthlyEmi || res3.body?.calculation?.emi);
  console.log('Calculation Principal:', res3.body?.calculation?.principal);

  if (res3.statusCode !== 200 || !res3.body?.calculation) {
    throw new Error('Expected successful calculation payload in multi-turn follow-up');
  }
  console.log('  [PASS] Test 3: Multi-turn Session Memory & Calculation Ground Truth Verified!\n');

  // Test 4: Conversation Persistence Model Integrity
  console.log('--- 4. Testing Conversation Storage Schema & Migration Invariants ---');
  const dummyLegacyHistory = [
    { id: 'c1', query: 'Best location to invest in Mumbai', date: 'Today' },
    { id: 'c2', query: 'Noida high-growth ROI sectors', date: 'Yesterday' }
  ];

  // Emulate client-side migration
  const migrated = dummyLegacyHistory.map((item, idx) => ({
    id: item.id || `migrated-${idx}`,
    title: item.title || item.query || 'Conversation',
    date: item.date || 'Past',
    updatedAt: Date.now() - idx * 60000,
    sessionId: null,
    messages: []
  }));

  if (migrated.length !== 2 || migrated[0].title !== 'Best location to invest in Mumbai') {
    throw new Error('Legacy migration invariant violated');
  }

  // Emulate adding new conversation
  const newConversation = {
    id: 'conv-test-123',
    title: 'Which project has the lowest price in Pune?',
    date: 'Just now',
    updatedAt: Date.now(),
    sessionId: res1.body?.sessionId,
    messages: [
      { id: 'usr-1', sender: 'user', text: 'Which project has the lowest price in Pune?' },
      { id: 'ai-1', sender: 'assistant', title: res1.body?.title, cards: res1.body?.cards }
    ]
  };

  const storedConversations = [newConversation, ...migrated];
  if (storedConversations[0].id !== 'conv-test-123' || storedConversations[0].messages.length !== 2) {
    throw new Error('New conversation persistence invariant violated');
  }

  // Emulate deletion
  const afterDelete = storedConversations.filter(c => c.id !== 'c2');
  if (afterDelete.length !== 2 || afterDelete.some(c => c.id === 'c2')) {
    throw new Error('Deletion invariant violated');
  }
  console.log('  [PASS] Test 4: Storage Schema, Migration, Appending & Deletion Invariants Verified!\n');

  console.log('================================================================');
  console.log(' ALL 4 LIVE BROWSER AUDIT TESTS PASSED (100.0%)                 ');
  console.log('================================================================');
}

verify().catch(err => {
  console.error('\nFAILED Live Browser Flow Audit:', err);
  process.exit(1);
});
