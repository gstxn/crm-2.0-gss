/**
 * Serviço para integração com Google Sheets
 */
const { google } = require('googleapis');

/**
 * Configura a autenticação com o Google Sheets usando Service Account ou API Key
 * @returns {Object} - Cliente autenticado do Google Sheets
 */
const getGoogleSheetsClient = () => {
  try {
    // Verificar se as variáveis de ambiente necessárias estão definidas
    const serviceAccountJson = process.env.GSHEETS_SERVICE_ACCOUNT_JSON;
    const apiKey = process.env.GOOGLE_API_KEY;
    
    // Se tiver Service Account, usar autenticação completa
    if (serviceAccountJson) {
      let credentials;
      
      try {
        // Tentar interpretar como JSON direto
        credentials = JSON.parse(serviceAccountJson);
      } catch (e) {
        // Se falhar, assumir que é um caminho para o arquivo
        const fs = require('fs');
        const path = require('path');
        const filePath = path.resolve(serviceAccountJson);
        
        if (!fs.existsSync(filePath)) {
          throw new Error(`Arquivo de credenciais não encontrado: ${filePath}`);
        }
        
        const fileContent = fs.readFileSync(filePath, 'utf8');
        credentials = JSON.parse(fileContent);
      }
      
      // Criar cliente JWT com as credenciais
      const auth = new google.auth.JWT(
        credentials.client_email,
        null,
        credentials.private_key,
        ['https://www.googleapis.com/auth/spreadsheets.readonly']
      );
      
      // Criar cliente do Sheets
      const sheets = google.sheets({ version: 'v4', auth });
      
      return sheets;
    }
    
    // Se tiver API Key, usar para planilhas públicas
    if (apiKey) {
      const sheets = google.sheets({ 
        version: 'v4', 
        auth: apiKey 
      });
      return sheets;
    }
    
    // Tentar sem autenticação para planilhas públicas
    console.log('Tentando acessar planilha pública sem autenticação');
    const sheets = google.sheets({ version: 'v4' });
    return sheets;
    
  } catch (error) {
    console.error('Erro ao configurar cliente do Google Sheets:', error);
    throw new Error(`Falha ao configurar Google Sheets: ${error.message}`);
  }
};

/**
 * Lê dados de uma planilha do Google Sheets
 * @returns {Promise<Array>} - Dados da planilha
 */
const lerPlanilhaGoogle = async () => {
  try {
    // Verificar se as variáveis de ambiente necessárias estão definidas
    const spreadsheetId = process.env.GSHEETS_SPREADSHEET_ID;
    const range = process.env.GSHEETS_RANGE_CLIENTES;
    
    if (!spreadsheetId || !range) {
      throw new Error('Variáveis de ambiente GSHEETS_SPREADSHEET_ID ou GSHEETS_RANGE_CLIENTES não definidas');
    }
    
    // Obter cliente autenticado
    const sheets = getGoogleSheetsClient();
    
    // Ler dados da planilha
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId,
      range,
    });
    
    const rows = response.data.values;
    
    if (!rows || rows.length === 0) {
      return { headers: [], rows: [] };
    }
    
    // Extrair cabeçalhos (primeira linha)
    const headers = rows[0];
    
    // Converter linhas em objetos
    const data = [];
    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      const obj = {};
      
      // Mapear valores para cabeçalhos
      for (let j = 0; j < headers.length; j++) {
        obj[headers[j]] = row[j] || '';
      }
      
      data.push(obj);
    }
    
    return { headers, rows: data };
  } catch (error) {
    console.error('Erro ao ler planilha do Google Sheets:', error);
    throw new Error(`Falha ao ler planilha do Google Sheets: ${error.message}`);
  }
};

/**
 * Lê dados de médicos de uma planilha do Google Sheets
 * @param {string} spreadsheetId - ID da planilha do Google Sheets
 * @param {string} range - Range da planilha (ex: 'Médicos!A1:Z1000')
 * @returns {Promise<Array>} - Dados dos médicos da planilha
 */
const lerPlanilhaGoogleMedicos = async (spreadsheetId, range = 'Médicos!A1:Z1000') => {
  try {
    if (!spreadsheetId) {
      throw new Error('ID da planilha do Google Sheets não fornecido');
    }
    
    let response;
    
    // Tentar usar cliente autenticado primeiro
    try {
      const sheets = getGoogleSheetsClient();
      response = await sheets.spreadsheets.values.get({
        spreadsheetId,
        range,
      });
    } catch (authError) {
       console.log('Falha na autenticação, tentando acesso público...');
       
       // Fallback para acesso público via HTTPS
       const https = require('https');
       const publicUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(range)}`;
       
       const httpResponse = await new Promise((resolve, reject) => {
         https.get(publicUrl, (res) => {
           let data = '';
           res.on('data', (chunk) => data += chunk);
           res.on('end', () => {
             try {
               resolve({ data: JSON.parse(data) });
             } catch (e) {
               reject(new Error('Falha ao processar resposta da API'));
             }
           });
         }).on('error', reject);
       });
       
       response = httpResponse;
     }
    
    const rows = response.data.values;
    
    if (!rows || rows.length === 0) {
      return { headers: [], rows: [] };
    }
    
    // Extrair cabeçalhos (primeira linha)
    const headers = rows[0];
    
    // Converter linhas em objetos
    const data = [];
    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      const obj = {};
      
      // Mapear valores para cabeçalhos
      for (let j = 0; j < headers.length; j++) {
        obj[headers[j]] = row[j] || '';
      }
      
      // Adicionar apenas se tiver dados essenciais (nome e pelo menos um contato)
      if (obj.nome && (obj.telefone || obj.whatsapp || obj.email)) {
        data.push(obj);
      }
    }
    
    return { headers, rows: data };
  } catch (error) {
    console.error('Erro ao ler planilha de médicos do Google Sheets:', error);
    throw new Error(`Falha ao ler planilha de médicos do Google Sheets: ${error.message}`);
  }
};

module.exports = {
  lerPlanilhaGoogle,
  lerPlanilhaGoogleMedicos
};