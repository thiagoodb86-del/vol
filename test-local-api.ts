async function test() {
  try {
    console.log('Fetching /api/health...');
    const healthRes = await fetch('http://localhost:3000/api/health');
    console.log('Health Status:', healthRes.status);
    
    console.log('Fetching /api/bulk-data...');
    const bulkRes = await fetch('http://localhost:3000/api/bulk-data');
    console.log('Bulk Status:', bulkRes.status);
    const data = await bulkRes.json();
    console.log('Bulk Data keys:', Object.keys(data));
    console.log('Orders count:', data.orders?.length);
  } catch (e) {
    console.error('Fetch error:', e.message);
  }
}
test();
