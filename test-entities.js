import http from 'http';

const start = Date.now();
http.get('http://localhost:3000/api/entities', (res) => {
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => console.log('Status:', res.statusCode, 'Time:', Date.now() - start, 'ms'));
}).on('error', err => console.error('Error:', err.message));
