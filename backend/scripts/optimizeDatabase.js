const mongoose = require('mongoose');
const { logger } = require('../utils/logger');
require('dotenv').config();

// Conectar ao MongoDB
const connectDB = async () => {
  try {
    const conn = await mongoose.connect(
      process.env.MONGODB_URI || 'mongodb://localhost:27017/crm_tese'
    );
    logger.info(`MongoDB Conectado: ${conn.connection.host}`);
    return conn;
  } catch (error) {
    logger.error('Erro ao conectar ao MongoDB:', error);
    process.exit(1);
  }
};

// Função para criar índices otimizados
const createOptimizedIndexes = async () => {
  try {
    const db = mongoose.connection.db;
    
    logger.info('Iniciando criação de índices otimizados...');

    // Índices para coleção de usuários
    await db.collection('users').createIndexes([
      { key: { email: 1 }, unique: true, background: true },
      { key: { createdAt: -1 }, background: true },
      { key: { lastLogin: -1 }, background: true, sparse: true },
      { key: { isActive: 1, role: 1 }, background: true }
    ]);
    logger.info('✓ Índices de usuários criados');

    // Índices para coleção de oportunidades (adicionais aos já existentes)
    await db.collection('oportunidades').createIndexes([
      // Índices compostos para queries complexas
      { key: { status: 1, especialidade: 1, 'local.cidade': 1 }, background: true },
      { key: { cliente: 1, status: 1, dataInicio: 1 }, background: true },
      { key: { criadoPor: 1, criadoEm: -1 }, background: true },
      { key: { atualizadoEm: -1, status: 1 }, background: true },
      
      // Índices para relatórios e dashboards
      { key: { dataInicio: 1, dataFim: 1 }, background: true },
      { key: { 'medicosIndicados.status': 1 }, background: true },
      { key: { 'medicosIndicados.dataIndicacao': -1 }, background: true },
      
      // Índice TTL para limpeza automática de oportunidades antigas (opcional)
      // { key: { criadoEm: 1 }, expireAfterSeconds: 31536000, background: true } // 1 ano
    ]);
    logger.info('✓ Índices de oportunidades otimizados');

    // Índices para coleção de médicos (adicionais)
    await db.collection('medicos').createIndexes([
      { key: { especialidade: 1, 'disponibilidade.viaja': 1 }, background: true },
      { key: { cidade: 1, estado: 1, especialidade: 1 }, background: true },
      { key: { criadoPor: 1, criadoEm: -1 }, background: true },
      { key: { 'oportunidades': 1 }, background: true, sparse: true }
    ]);
    logger.info('✓ Índices de médicos otimizados');

    // Índices para coleção de clientes (adicionais)
    await db.collection('clientes').createIndexes([
      { key: { ativo: 1, tipo: 1, 'endereco.cidade': 1 }, background: true },
      { key: { tags: 1, ativo: 1 }, background: true },
      { key: { fonte: 1, criadoEm: -1 }, background: true },
      { key: { 'contatos.tipo': 1, 'contatos.valor': 1 }, background: true }
    ]);
    logger.info('✓ Índices de clientes otimizados');

    // Índices para logs de auditoria
    await db.collection('auditlogs').createIndexes([
      { key: { timestamp: -1, action: 1 }, background: true },
      { key: { user: 1, timestamp: -1 }, background: true },
      { key: { entity: 1, entityId: 1 }, background: true },
      { key: { ipAddress: 1, timestamp: -1 }, background: true },
      
      // TTL para limpeza automática de logs antigos (90 dias)
      { key: { timestamp: 1 }, expireAfterSeconds: 7776000, background: true }
    ]);
    logger.info('✓ Índices de auditoria criados');

    // Índices para coleção de admin users
    await db.collection('adminusers').createIndexes([
      { key: { email: 1 }, unique: true, background: true },
      { key: { role: 1, isActive: 1 }, background: true },
      { key: { lastLogin: -1 }, background: true, sparse: true }
    ]);
    logger.info('✓ Índices de admin users criados');

    logger.info('Todos os índices otimizados foram criados com sucesso!');
  } catch (error) {
    logger.error('Erro ao criar índices:', error);
    throw error;
  }
};

// Função para analisar performance das queries
const analyzeQueryPerformance = async () => {
  try {
    const db = mongoose.connection.db;
    
    logger.info('Analisando performance das queries...');

    // Verificar estatísticas das coleções
    const collections = ['users', 'oportunidades', 'medicos', 'clientes', 'auditlogs'];
    
    for (const collectionName of collections) {
      const stats = await db.collection(collectionName).stats();
      logger.info(`📊 ${collectionName}:`, {
        documentos: stats.count,
        tamanhoMedio: Math.round(stats.avgObjSize),
        tamanhoTotal: Math.round(stats.size / 1024 / 1024) + 'MB',
        indices: stats.nindexes
      });
    }

    // Verificar índices não utilizados (requer MongoDB 4.4+)
    try {
      const indexStats = await db.collection('oportunidades').aggregate([
        { $indexStats: {} }
      ]).toArray();
      
      logger.info('📈 Estatísticas de uso de índices (Oportunidades):');
      indexStats.forEach(stat => {
        logger.info(`  ${stat.name}: ${stat.accesses.ops} acessos`);
      });
    } catch (error) {
      logger.warn('Estatísticas de índices não disponíveis (MongoDB < 4.4)');
    }

  } catch (error) {
    logger.error('Erro ao analisar performance:', error);
  }
};

// Função para otimizar configurações do MongoDB
const optimizeMongoDBSettings = async () => {
  try {
    const db = mongoose.connection.db;
    
    logger.info('Aplicando configurações de otimização...');

    // Configurar profiler para queries lentas (> 100ms)
    await db.admin().command({
      profile: 2,
      slowms: 100,
      sampleRate: 0.1 // 10% das queries
    });
    logger.info('✓ Profiler configurado para queries > 100ms');

    // Verificar configurações atuais
    const serverStatus = await db.admin().serverStatus();
    logger.info('📊 Status do servidor:', {
      versao: serverStatus.version,
      uptime: Math.round(serverStatus.uptime / 3600) + 'h',
      conexoes: serverStatus.connections.current + '/' + serverStatus.connections.available
    });

  } catch (error) {
    logger.error('Erro ao otimizar configurações:', error);
  }
};

// Função para limpeza de dados antigos
const cleanupOldData = async () => {
  try {
    logger.info('Iniciando limpeza de dados antigos...');

    // Limpar logs de auditoria antigos (mais de 90 dias)
    const ninetyDaysAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
    const auditResult = await mongoose.connection.db.collection('auditlogs')
      .deleteMany({ timestamp: { $lt: ninetyDaysAgo } });
    
    logger.info(`✓ Removidos ${auditResult.deletedCount} logs de auditoria antigos`);

    // Limpar sessões expiradas (se existir coleção de sessões)
    try {
      const sessionResult = await mongoose.connection.db.collection('sessions')
        .deleteMany({ expires: { $lt: new Date() } });
      logger.info(`✓ Removidas ${sessionResult.deletedCount} sessões expiradas`);
    } catch (error) {
      // Coleção de sessões pode não existir
    }

    // Compactar coleções para liberar espaço
    const collections = ['auditlogs', 'oportunidades', 'medicos', 'clientes'];
    for (const collectionName of collections) {
      try {
        await mongoose.connection.db.command({ compact: collectionName });
        logger.info(`✓ Coleção ${collectionName} compactada`);
      } catch (error) {
        logger.warn(`Não foi possível compactar ${collectionName}:`, error.message);
      }
    }

  } catch (error) {
    logger.error('Erro na limpeza de dados:', error);
  }
};

// Função principal de otimização
const optimizeDatabase = async () => {
  try {
    await connectDB();
    
    logger.info('🚀 Iniciando otimização completa do banco de dados...');
    
    await createOptimizedIndexes();
    await analyzeQueryPerformance();
    await optimizeMongoDBSettings();
    await cleanupOldData();
    
    logger.info('✅ Otimização do banco de dados concluída com sucesso!');
    
  } catch (error) {
    logger.error('❌ Erro durante a otimização:', error);
    process.exit(1);
  } finally {
    await mongoose.connection.close();
    logger.info('Conexão com MongoDB fechada.');
  }
};

// Executar se chamado diretamente
if (require.main === module) {
  optimizeDatabase();
}

module.exports = {
  optimizeDatabase,
  createOptimizedIndexes,
  analyzeQueryPerformance,
  optimizeMongoDBSettings,
  cleanupOldData
};