const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const path = require('path');
const fs = require('fs');

console.log('Iniciando teste de inicialização do WhatsApp...');

// Configurar diretório de sessão
const sessionPath = path.join(__dirname, 'sessions', 'whatsapp-test');

// Criar diretório se não existir
if (!fs.existsSync(sessionPath)) {
  fs.mkdirSync(sessionPath, { recursive: true });
  console.log('Diretório de sessão criado:', sessionPath);
}

// Criar cliente WhatsApp
const client = new Client({
  authStrategy: new LocalAuth({
    clientId: 'crm-whatsapp-test',
    dataPath: sessionPath
  }),
  puppeteer: {
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-accelerated-2d-canvas',
      '--no-first-run',
      '--no-zygote',
      '--single-process',
      '--disable-gpu'
    ]
  }
});

// Event listeners
client.on('qr', (qr) => {
  console.log('\n=== QR CODE GERADO ===');
  console.log('Escaneie o QR code abaixo com seu WhatsApp:');
  qrcode.generate(qr, { small: true });
  console.log('\nOu acesse: https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=' + encodeURIComponent(qr));
});

client.on('ready', () => {
  console.log('\n✅ WhatsApp client está pronto!');
  console.log('Cliente conectado com sucesso.');
  
  // Testar algumas funcionalidades básicas
  setTimeout(async () => {
    try {
      const info = await client.info;
      console.log('Informações do cliente:', {
        wid: info.wid,
        pushname: info.pushname,
        platform: info.platform
      });
      
      console.log('\n✅ Teste concluído com sucesso!');
      process.exit(0);
    } catch (error) {
      console.error('Erro ao obter informações:', error.message);
      process.exit(1);
    }
  }, 2000);
});

client.on('authenticated', () => {
  console.log('✅ Cliente autenticado!');
});

client.on('auth_failure', (msg) => {
  console.error('❌ Falha na autenticação:', msg);
  process.exit(1);
});

client.on('disconnected', (reason) => {
  console.log('❌ Cliente desconectado:', reason);
  process.exit(1);
});

// Capturar erros não tratados
process.on('unhandledRejection', (error) => {
  console.error('❌ Erro não tratado:', error);
  process.exit(1);
});

process.on('uncaughtException', (error) => {
  console.error('❌ Exceção não capturada:', error);
  process.exit(1);
});

// Timeout de segurança
setTimeout(() => {
  console.log('\n⏰ Timeout atingido. Encerrando teste...');
  process.exit(1);
}, 60000); // 1 minuto

console.log('Inicializando cliente WhatsApp...');
client.initialize().catch(error => {
  console.error('❌ Erro na inicialização:', error);
  process.exit(1);
});