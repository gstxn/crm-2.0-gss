const { exec } = require('child_process');
const fs = require('fs').promises;
const path = require('path');
const { logger } = require('../utils/logger');
require('dotenv').config();

// Configurações de backup
const BACKUP_CONFIG = {
  mongoUri: process.env.MONGODB_URI || 'mongodb://localhost:27017/crm_tese',
  backupDir: process.env.BACKUP_DIR || path.join(__dirname, '..', 'backups'),
  retentionDays: parseInt(process.env.BACKUP_RETENTION_DAYS) || 30,
  compressionLevel: 6, // Nível de compressão (0-9)
  maxBackupSize: 1024 * 1024 * 1024, // 1GB em bytes
};

// Função para criar diretório de backup se não existir
const ensureBackupDirectory = async () => {
  try {
    await fs.access(BACKUP_CONFIG.backupDir);
  } catch (error) {
    logger.info(`Criando diretório de backup: ${BACKUP_CONFIG.backupDir}`);
    await fs.mkdir(BACKUP_CONFIG.backupDir, { recursive: true });
  }
};

// Função para executar comando shell de forma assíncrona
const execAsync = (command) => {
  return new Promise((resolve, reject) => {
    exec(command, (error, stdout, stderr) => {
      if (error) {
        reject({ error, stderr });
      } else {
        resolve({ stdout, stderr });
      }
    });
  });
};

// Função para obter informações do banco de dados
const getDatabaseInfo = async () => {
  try {
    const mongoose = require('mongoose');
    
    if (mongoose.connection.readyState !== 1) {
      await mongoose.connect(BACKUP_CONFIG.mongoUri);
    }

    const db = mongoose.connection.db;
    const stats = await db.stats();
    const collections = await db.listCollections().toArray();

    return {
      databaseName: db.databaseName,
      collections: collections.length,
      dataSize: stats.dataSize,
      storageSize: stats.storageSize,
      indexes: stats.indexes,
      objects: stats.objects
    };
  } catch (error) {
    logger.error('Erro ao obter informações do banco:', error);
    throw error;
  }
};

// Função principal de backup
const createBackup = async (options = {}) => {
  const startTime = Date.now();
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupName = `backup_${timestamp}`;
  const backupPath = path.join(BACKUP_CONFIG.backupDir, backupName);
  
  try {
    logger.info('🚀 Iniciando processo de backup...');
    
    await ensureBackupDirectory();
    
    // Obter informações do banco antes do backup
    const dbInfo = await getDatabaseInfo();
    logger.info('📊 Informações do banco:', dbInfo);

    // Verificar se há espaço suficiente (estimativa)
    const estimatedSize = dbInfo.storageSize * 0.7; // Estimativa com compressão
    if (estimatedSize > BACKUP_CONFIG.maxBackupSize) {
      throw new Error(`Backup estimado (${Math.round(estimatedSize / 1024 / 1024)}MB) excede o limite configurado`);
    }

    // Construir comando mongodump
    const uri = new URL(BACKUP_CONFIG.mongoUri);
    const databaseName = uri.pathname.substring(1) || 'crm_tese';
    
    let mongodumpCmd = `mongodump`;
    
    // Adicionar parâmetros de conexão
    if (uri.hostname !== 'localhost') {
      mongodumpCmd += ` --host ${uri.hostname}:${uri.port || 27017}`;
    }
    
    if (uri.username && uri.password) {
      mongodumpCmd += ` --username ${uri.username} --password ${uri.password}`;
    }
    
    mongodumpCmd += ` --db ${databaseName}`;
    mongodumpCmd += ` --out "${backupPath}"`;
    mongodumpCmd += ` --gzip`; // Compressão nativa do mongodump
    
    // Adicionar opções específicas se fornecidas
    if (options.collections && options.collections.length > 0) {
      mongodumpCmd += ` --collection ${options.collections.join(' --collection ')}`;
    }
    
    if (options.query) {
      mongodumpCmd += ` --query '${JSON.stringify(options.query)}'`;
    }

    logger.info(`Executando: ${mongodumpCmd.replace(/--password \S+/, '--password ***')}`);
    
    // Executar backup
    const { stdout, stderr } = await execAsync(mongodumpCmd);
    
    if (stderr && !stderr.includes('done dumping')) {
      logger.warn('Avisos durante o backup:', stderr);
    }

    // Verificar se o backup foi criado
    const backupStats = await fs.stat(backupPath);
    if (!backupStats.isDirectory()) {
      throw new Error('Diretório de backup não foi criado');
    }

    // Calcular tamanho do backup
    const backupSize = await calculateDirectorySize(backupPath);
    const duration = Date.now() - startTime;

    // Criar arquivo de metadados
    const metadata = {
      timestamp: new Date().toISOString(),
      databaseName,
      backupName,
      backupPath,
      backupSize,
      duration,
      dbInfo,
      options,
      version: '1.0'
    };

    await fs.writeFile(
      path.join(backupPath, 'metadata.json'),
      JSON.stringify(metadata, null, 2)
    );

    logger.info('✅ Backup concluído com sucesso!', {
      nome: backupName,
      tamanho: `${Math.round(backupSize / 1024 / 1024)}MB`,
      duracao: `${Math.round(duration / 1000)}s`,
      colecoes: dbInfo.collections,
      documentos: dbInfo.objects
    });

    return {
      success: true,
      backupName,
      backupPath,
      backupSize,
      duration,
      metadata
    };

  } catch (error) {
    logger.error('❌ Erro durante o backup:', error);
    
    // Tentar limpar backup parcial
    try {
      await fs.rmdir(backupPath, { recursive: true });
    } catch (cleanupError) {
      logger.error('Erro ao limpar backup parcial:', cleanupError);
    }
    
    throw error;
  }
};

// Função para calcular tamanho de diretório
const calculateDirectorySize = async (dirPath) => {
  let totalSize = 0;
  
  const items = await fs.readdir(dirPath, { withFileTypes: true });
  
  for (const item of items) {
    const itemPath = path.join(dirPath, item.name);
    
    if (item.isDirectory()) {
      totalSize += await calculateDirectorySize(itemPath);
    } else {
      const stats = await fs.stat(itemPath);
      totalSize += stats.size;
    }
  }
  
  return totalSize;
};

// Função para listar backups existentes
const listBackups = async () => {
  try {
    await ensureBackupDirectory();
    
    const items = await fs.readdir(BACKUP_CONFIG.backupDir, { withFileTypes: true });
    const backups = [];
    
    for (const item of items) {
      if (item.isDirectory() && item.name.startsWith('backup_')) {
        const backupPath = path.join(BACKUP_CONFIG.backupDir, item.name);
        const metadataPath = path.join(backupPath, 'metadata.json');
        
        try {
          const metadataContent = await fs.readFile(metadataPath, 'utf8');
          const metadata = JSON.parse(metadataContent);
          
          const stats = await fs.stat(backupPath);
          
          backups.push({
            name: item.name,
            path: backupPath,
            created: metadata.timestamp || stats.birthtime.toISOString(),
            size: metadata.backupSize || await calculateDirectorySize(backupPath),
            duration: metadata.duration,
            collections: metadata.dbInfo?.collections,
            documents: metadata.dbInfo?.objects
          });
        } catch (error) {
          // Se não conseguir ler metadados, usar informações básicas
          const stats = await fs.stat(backupPath);
          backups.push({
            name: item.name,
            path: backupPath,
            created: stats.birthtime.toISOString(),
            size: await calculateDirectorySize(backupPath),
            hasMetadata: false
          });
        }
      }
    }
    
    // Ordenar por data de criação (mais recente primeiro)
    backups.sort((a, b) => new Date(b.created) - new Date(a.created));
    
    return backups;
  } catch (error) {
    logger.error('Erro ao listar backups:', error);
    return [];
  }
};

// Função para limpar backups antigos
const cleanupOldBackups = async () => {
  try {
    logger.info('🧹 Iniciando limpeza de backups antigos...');
    
    const backups = await listBackups();
    const cutoffDate = new Date(Date.now() - (BACKUP_CONFIG.retentionDays * 24 * 60 * 60 * 1000));
    
    let removedCount = 0;
    let freedSpace = 0;
    
    for (const backup of backups) {
      const backupDate = new Date(backup.created);
      
      if (backupDate < cutoffDate) {
        logger.info(`Removendo backup antigo: ${backup.name} (${backupDate.toLocaleDateString()})`);
        
        try {
          await fs.rmdir(backup.path, { recursive: true });
          removedCount++;
          freedSpace += backup.size;
        } catch (error) {
          logger.error(`Erro ao remover backup ${backup.name}:`, error);
        }
      }
    }
    
    if (removedCount > 0) {
      logger.info(`✅ Limpeza concluída: ${removedCount} backups removidos, ${Math.round(freedSpace / 1024 / 1024)}MB liberados`);
    } else {
      logger.info('✅ Nenhum backup antigo para remover');
    }
    
    return { removedCount, freedSpace };
  } catch (error) {
    logger.error('Erro na limpeza de backups:', error);
    throw error;
  }
};

// Função para restaurar backup
const restoreBackup = async (backupName, options = {}) => {
  try {
    logger.info(`🔄 Iniciando restauração do backup: ${backupName}`);
    
    const backupPath = path.join(BACKUP_CONFIG.backupDir, backupName);
    
    // Verificar se o backup existe
    await fs.access(backupPath);
    
    // Ler metadados se disponíveis
    let metadata = null;
    try {
      const metadataContent = await fs.readFile(path.join(backupPath, 'metadata.json'), 'utf8');
      metadata = JSON.parse(metadataContent);
    } catch (error) {
      logger.warn('Metadados do backup não encontrados');
    }
    
    // Construir comando mongorestore
    const uri = new URL(BACKUP_CONFIG.mongoUri);
    const databaseName = options.targetDatabase || (metadata?.databaseName) || uri.pathname.substring(1) || 'crm_tese';
    
    let mongorestoreCmd = `mongorestore`;
    
    // Adicionar parâmetros de conexão
    if (uri.hostname !== 'localhost') {
      mongorestoreCmd += ` --host ${uri.hostname}:${uri.port || 27017}`;
    }
    
    if (uri.username && uri.password) {
      mongorestoreCmd += ` --username ${uri.username} --password ${uri.password}`;
    }
    
    mongorestoreCmd += ` --db ${databaseName}`;
    mongorestoreCmd += ` --gzip`; // Descompressão nativa
    
    if (options.drop) {
      mongorestoreCmd += ` --drop`; // Remover coleções existentes antes da restauração
    }
    
    // Caminho para os dados do backup
    const dataPath = path.join(backupPath, metadata?.databaseName || databaseName);
    mongorestoreCmd += ` "${dataPath}"`;
    
    logger.info(`Executando: ${mongorestoreCmd.replace(/--password \S+/, '--password ***')}`);
    
    const startTime = Date.now();
    const { stdout, stderr } = await execAsync(mongorestoreCmd);
    const duration = Date.now() - startTime;
    
    if (stderr && !stderr.includes('done')) {
      logger.warn('Avisos durante a restauração:', stderr);
    }
    
    logger.info(`✅ Restauração concluída em ${Math.round(duration / 1000)}s`);
    
    return {
      success: true,
      backupName,
      targetDatabase: databaseName,
      duration,
      metadata
    };
    
  } catch (error) {
    logger.error('❌ Erro durante a restauração:', error);
    throw error;
  }
};

// Função para verificar integridade do backup
const verifyBackup = async (backupName) => {
  try {
    const backupPath = path.join(BACKUP_CONFIG.backupDir, backupName);
    
    // Verificar se o diretório existe
    const stats = await fs.stat(backupPath);
    if (!stats.isDirectory()) {
      throw new Error('Backup não é um diretório válido');
    }
    
    // Verificar metadados
    let metadata = null;
    try {
      const metadataContent = await fs.readFile(path.join(backupPath, 'metadata.json'), 'utf8');
      metadata = JSON.parse(metadataContent);
    } catch (error) {
      logger.warn('Metadados não encontrados ou inválidos');
    }
    
    // Verificar estrutura do backup
    const items = await fs.readdir(backupPath);
    const hasCollections = items.some(item => item.endsWith('.bson.gz') || item.endsWith('.bson'));
    
    if (!hasCollections) {
      throw new Error('Nenhum arquivo de coleção encontrado no backup');
    }
    
    const currentSize = await calculateDirectorySize(backupPath);
    
    return {
      valid: true,
      backupName,
      backupPath,
      currentSize,
      originalSize: metadata?.backupSize,
      collections: items.filter(item => item.endsWith('.bson.gz') || item.endsWith('.bson')).length,
      hasMetadata: !!metadata,
      metadata
    };
    
  } catch (error) {
    return {
      valid: false,
      backupName,
      error: error.message
    };
  }
};

// Função para backup incremental (baseado em timestamp)
const createIncrementalBackup = async (lastBackupDate) => {
  const query = {
    $or: [
      { criadoEm: { $gte: new Date(lastBackupDate) } },
      { atualizadoEm: { $gte: new Date(lastBackupDate) } }
    ]
  };
  
  return await createBackup({
    query,
    type: 'incremental',
    since: lastBackupDate
  });
};

// Executar se chamado diretamente
if (require.main === module) {
  const command = process.argv[2];
  
  switch (command) {
    case 'create':
      createBackup().catch(console.error);
      break;
    case 'list':
      listBackups().then(backups => {
        console.log('Backups disponíveis:');
        backups.forEach(backup => {
          console.log(`- ${backup.name} (${new Date(backup.created).toLocaleString()}) - ${Math.round(backup.size / 1024 / 1024)}MB`);
        });
      }).catch(console.error);
      break;
    case 'cleanup':
      cleanupOldBackups().catch(console.error);
      break;
    case 'restore':
      const backupName = process.argv[3];
      if (!backupName) {
        console.error('Nome do backup é obrigatório para restauração');
        process.exit(1);
      }
      restoreBackup(backupName).catch(console.error);
      break;
    case 'verify':
      const verifyName = process.argv[3];
      if (!verifyName) {
        console.error('Nome do backup é obrigatório para verificação');
        process.exit(1);
      }
      verifyBackup(verifyName).then(result => {
        console.log('Resultado da verificação:', result);
      }).catch(console.error);
      break;
    default:
      console.log('Comandos disponíveis:');
      console.log('  node backup.js create    - Criar novo backup');
      console.log('  node backup.js list      - Listar backups');
      console.log('  node backup.js cleanup   - Limpar backups antigos');
      console.log('  node backup.js restore <nome> - Restaurar backup');
      console.log('  node backup.js verify <nome>  - Verificar backup');
  }
}

module.exports = {
  createBackup,
  listBackups,
  cleanupOldBackups,
  restoreBackup,
  verifyBackup,
  createIncrementalBackup,
  BACKUP_CONFIG
};