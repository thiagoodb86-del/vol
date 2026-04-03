import https from 'https';

https.get('https://voltim.com.br/wp-content/uploads/2022/06/logo_voltim.jpg', {
  headers: {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'
  }
}, (res) => {
  console.log('Status:', res.statusCode);
}).on('error', err => console.error(err));
