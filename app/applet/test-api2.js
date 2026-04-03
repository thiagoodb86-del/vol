import http from 'http';

http.get('http://localhost:3000/api/orders', (res) => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => console.log('Status:', res.statusCode, 'Data:', data.substring(0, 100)));
}).on('error', err => console.error('Error:', err.message));
