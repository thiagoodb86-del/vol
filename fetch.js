const https = require('https');
https.get('https://voltim.com.br/', (res) => {
  let data = '';
  res.on('data', (chunk) => { data += chunk; });
  res.on('end', () => {
    console.log(data.substring(0, 5000));
  });
}).on('error', (err) => {
  console.log('Error: ' + err.message);
});
