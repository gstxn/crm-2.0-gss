const express = require('express');
const router = express.Router();

// Dados estáticos para filtros (podem ser movidos para banco de dados posteriormente)
const especialidades = [
  { id: "1", nome: "Alergia e Imunologia" },
  { id: "2", nome: "Anestesiologia" },
  { id: "3", nome: "Angiologia" },
  { id: "4", nome: "Cardiologia" },
  { id: "5", nome: "Cirurgia Cardiovascular" },
  { id: "6", nome: "Cirurgia da Mão" },
  { id: "7", nome: "Cirurgia de Cabeça e Pescoço" },
  { id: "8", nome: "Cirurgia do Aparelho Digestivo" },
  { id: "9", nome: "Cirurgia Geral" },
  { id: "10", nome: "Cirurgia Oncológica" },
  { id: "11", nome: "Cirurgia Pediátrica" },
  { id: "12", nome: "Cirurgia Plástica" },
  { id: "13", nome: "Cirurgia Torácica" },
  { id: "14", nome: "Cirurgia Vascular" },
  { id: "15", nome: "Clínica Médica" },
  { id: "16", nome: "Coloproctologia" },
  { id: "17", nome: "Dermatologia" },
  { id: "18", nome: "Endocrinologia e Metabologia" },
  { id: "19", nome: "Endoscopia" },
  { id: "20", nome: "Gastroenterologia" },
  { id: "21", nome: "Genética Médica" },
  { id: "22", nome: "Geriatria" },
  { id: "23", nome: "Ginecologia e Obstetrícia" },
  { id: "24", nome: "Hematologia e Hemoterapia" },
  { id: "25", nome: "Homeopatia" },
  { id: "26", nome: "Infectologia" },
  { id: "27", nome: "Medicina de Emergência" },
  { id: "28", nome: "Medicina de Família e Comunidade" },
  { id: "29", nome: "Medicina do Trabalho" },
  { id: "30", nome: "Medicina Esportiva" },
  { id: "31", nome: "Medicina Física e Reabilitação" },
  { id: "32", nome: "Medicina Intensiva" },
  { id: "33", nome: "Medicina Legal e Perícia Médica" },
  { id: "34", nome: "Medicina Nuclear" },
  { id: "35", nome: "Medicina Preventiva e Social" },
  { id: "36", nome: "Nefrologia" },
  { id: "37", nome: "Neurocirurgia" },
  { id: "38", nome: "Neurologia" },
  { id: "39", nome: "Nutrologia" },
  { id: "40", nome: "Oftalmologia" },
  { id: "41", nome: "Oncologia Clínica" },
  { id: "42", nome: "Ortopedia e Traumatologia" },
  { id: "43", nome: "Otorrinolaringologia" },
  { id: "44", nome: "Patologia" },
  { id: "45", nome: "Patologia Clínica/Medicina Laboratorial" },
  { id: "46", nome: "Pediatria" },
  { id: "47", nome: "Pneumologia" },
  { id: "48", nome: "Psiquiatria" },
  { id: "49", nome: "Radiologia e Diagnóstico por Imagem" },
  { id: "50", nome: "Radioterapia" },
  { id: "51", nome: "Reumatologia" },
  { id: "52", nome: "Urologia" }
];

const estados = [
  { uf: "AC", nome: "Acre" },
  { uf: "AL", nome: "Alagoas" },
  { uf: "AP", nome: "Amapá" },
  { uf: "AM", nome: "Amazonas" },
  { uf: "BA", nome: "Bahia" },
  { uf: "CE", nome: "Ceará" },
  { uf: "DF", nome: "Distrito Federal" },
  { uf: "ES", nome: "Espírito Santo" },
  { uf: "GO", nome: "Goiás" },
  { uf: "MA", nome: "Maranhão" },
  { uf: "MT", nome: "Mato Grosso" },
  { uf: "MS", nome: "Mato Grosso do Sul" },
  { uf: "MG", nome: "Minas Gerais" },
  { uf: "PA", nome: "Pará" },
  { uf: "PB", nome: "Paraíba" },
  { uf: "PR", nome: "Paraná" },
  { uf: "PE", nome: "Pernambuco" },
  { uf: "PI", nome: "Piauí" },
  { uf: "RJ", nome: "Rio de Janeiro" },
  { uf: "RN", nome: "Rio Grande do Norte" },
  { uf: "RS", nome: "Rio Grande do Sul" },
  { uf: "RO", nome: "Rondônia" },
  { uf: "RR", nome: "Roraima" },
  { uf: "SC", nome: "Santa Catarina" },
  { uf: "SP", nome: "São Paulo" },
  { uf: "SE", nome: "Sergipe" },
  { uf: "TO", nome: "Tocantins" }
];

const cidades = [
  { id: "1", nome: "Itajaí", uf: "SC" },
  { id: "2", nome: "Florianópolis", uf: "SC" },
  { id: "3", nome: "Curitiba", uf: "PR" },
  { id: "4", nome: "Porto Alegre", uf: "RS" },
  { id: "5", nome: "São Paulo", uf: "SP" },
  { id: "6", nome: "Rio de Janeiro", uf: "RJ" },
  { id: "7", nome: "Belo Horizonte", uf: "MG" },
  { id: "8", nome: "Salvador", uf: "BA" },
  { id: "9", nome: "Brasília", uf: "DF" },
  { id: "10", nome: "Fortaleza", uf: "CE" }
];

// GET /api/filters - Retorna dados para filtros
router.get('/', (req, res) => {
  try {
    res.json({
      success: true,
      especialidades,
      estados,
      cidades
    });
  } catch (error) {
    console.error('Erro ao obter filtros:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor',
      error: error.message
    });
  }
});

// GET /api/filters/especialidades - Retorna apenas especialidades
router.get('/especialidades', (req, res) => {
  try {
    res.json({
      success: true,
      data: especialidades
    });
  } catch (error) {
    console.error('Erro ao obter especialidades:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor',
      error: error.message
    });
  }
});

// GET /api/filters/estados - Retorna apenas estados
router.get('/estados', (req, res) => {
  try {
    res.json({
      success: true,
      data: estados
    });
  } catch (error) {
    console.error('Erro ao obter estados:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor',
      error: error.message
    });
  }
});

// GET /api/filters/cidades - Retorna cidades (opcionalmente filtradas por UF)
router.get('/cidades', (req, res) => {
  try {
    const { uf } = req.query;
    let cidadesFiltradas = cidades;
    
    if (uf && uf !== 'todas') {
      cidadesFiltradas = cidades.filter(cidade => cidade.uf === uf);
    }
    
    res.json({
      success: true,
      data: cidadesFiltradas
    });
  } catch (error) {
    console.error('Erro ao obter cidades:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor',
      error: error.message
    });
  }
});

module.exports = router;