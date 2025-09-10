const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');
const path = require('path');

// Configurações
const BASE_URL = 'http://localhost:5000';
const LOGIN_URL = `${BASE_URL}/api/users/login`;
const IMPORT_URL = `${BASE_URL}/api/medicos-disparo/importar`;

// Credenciais de login
const credentials = {
  username: 'admin@crm.com',
  password: 'admin123'
};

// Caminho da planilha
const planilhaPath = path.join(__dirname, '..', 'relatorio_contatos_com_estado.xlsx');

async function importarPlanilha() {
  try {
    console.log('=== IMPORTAÇÃO AUTOMÁTICA DA PLANILHA RELATÓRIO CONTATOS ===');
    
    // Verificar se a planilha existe
    if (!fs.existsSync(planilhaPath)) {
      console.error('❌ Planilha não encontrada:', planilhaPath);
      return;
    }
    
    console.log('✅ Planilha encontrada:', planilhaPath);
    
    // 1. Fazer login
    console.log('\n🔐 Fazendo login...');
    const loginResponse = await axios.post(LOGIN_URL, credentials);
    
    if (!loginResponse.data.token) {
      console.error('❌ Erro no login: Token não recebido');
      return;
    }
    
    const token = loginResponse.data.token;
    console.log('✅ Login realizado com sucesso');
    
    // 2. Preparar FormData para upload
    console.log('\n📤 Preparando upload da planilha...');
    const formData = new FormData();
    formData.append('arquivo', fs.createReadStream(planilhaPath));
    
    // 3. Fazer upload e importação
    console.log('📊 Iniciando importação...');
    const importResponse = await axios.post(IMPORT_URL, formData, {
      headers: {
        ...formData.getHeaders(),
        'Authorization': `Bearer ${token}`
      }
    });
    
    // 4. Exibir resultado
    console.log('\n🎉 IMPORTAÇÃO CONCLUÍDA COM SUCESSO!');
    console.log('📈 Resultado:', importResponse.data);
    
    if (importResponse.data.resumo) {
      const { inseridos, atualizados, ignorados } = importResponse.data.resumo;
      console.log(`\n📊 Resumo da importação:`);
      console.log(`   • Inseridos: ${inseridos}`);
      console.log(`   • Atualizados: ${atualizados}`);
      console.log(`   • Ignorados: ${ignorados}`);
    }
    
  } catch (error) {
    console.error('\n❌ ERRO NA IMPORTAÇÃO:');
    
    if (error.response) {
      console.error('Status:', error.response.status);
      console.error('Dados:', error.response.data);
    } else {
      console.error('Erro:', error.message);
    }
  }
}

// Executar importação
importarPlanilha();