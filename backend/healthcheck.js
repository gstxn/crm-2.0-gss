const http = require('http');
const mongoose = require('mongoose');

// Configurações
const PORT = process.env.PORT || 3001;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/crm_database';

// Função para verificar a saúde da aplicação
async function healthCheck() {
  try {
    // 1. Verificar se o servidor HTTP está respondendo
    const serverCheck = await new Promise((resolve, reject) => {
      const req = http.request(
        {
          hostname: 'localhost',
          port: PORT,
          path: '/api/health',
          method: 'GET',
          timeout: 5000,
        },
        (res) => {
          if (res.statusCode === 200) {
            resolve(true);
          } else {
            reject(new Error(`Server returned status ${res.statusCode}`));
          }
        }
      );
      
      req.on('error', reject);
      req.on('timeout', () => reject(new Error('Server timeout')));
      req.end();
    });

    // 2. Verificar conexão com MongoDB
    if (mongoose.connection.readyState !== 1) {
      throw new Error('MongoDB not connected');
    }

    // 3. Teste básico de operação no banco
    await mongoose.connection.db.admin().ping();

    console.log('✅ Health check passed');
    process.exit(0);
  } catch (error) {
    console.error('❌ Health check failed:', error.message);
    process.exit(1);
  }
}

// Executar health check
healthCheck();