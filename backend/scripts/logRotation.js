const fs = require('fs');
const path = require('path');
const { promisify } = require('util');
const { logger } = require('../utils/logger');

const readdir = promisify(fs.readdir);
const stat = promisify(fs.stat);
const unlink = promisify(fs.unlink);
const rename = promisify(fs.rename);

/**
 * Configurações de rotação de logs
 */
const LOG_CONFIG = {
  // Diretório de logs
  logDir: path.join(__dirname, '../logs'),
  
  // Retenção de logs (em dias)
  retentionDays: {
    app: 30,      // Logs da aplicação
    error: 60,    // Logs de erro
    access: 7,    // Logs de acesso
    audit: 90     // Logs de auditoria
  },
  
  // Tamanho máximo dos arquivos (em MB)
  maxFileSize: {
    app: 50,
    error: 100,
    access: 20,
    audit: 200
  },
  
  // Compressão de logs antigos
  compressAfterDays: 7
};

/**
 * Verifica se um arquivo deve ser removido baseado na idade
 */
const shouldRemoveFile = (filePath, retentionDays) => {
  try {
    const stats = fs.statSync(filePath);
    const fileAge = (Date.now() - stats.mtime.getTime()) / (1000 * 60 * 60 * 24);
    return fileAge > retentionDays;
  } catch (error) {
    logger.error('Erro ao verificar arquivo para remoção', { filePath, error: error.message });
    return false;
  }
};

/**
 * Verifica se um arquivo excede o tamanho máximo
 */
const shouldRotateFile = (filePath, maxSizeMB) => {
  try {
    const stats = fs.statSync(filePath);
    const fileSizeMB = stats.size / (1024 * 1024);
    return fileSizeMB > maxSizeMB;
  } catch (error) {
    logger.error('Erro ao verificar tamanho do arquivo', { filePath, error: error.message });
    return false;
  }
};

/**
 * Rotaciona um arquivo de log
 */
const rotateLogFile = async (filePath) => {
  try {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const ext = path.extname(filePath);
    const baseName = path.basename(filePath, ext);
    const dir = path.dirname(filePath);
    
    const rotatedPath = path.join(dir, `${baseName}-${timestamp}${ext}`);
    
    await rename(filePath, rotatedPath);
    logger.info('Arquivo de log rotacionado', { original: filePath, rotated: rotatedPath });
    
    return rotatedPath;
  } catch (error) {
    logger.error('Erro ao rotacionar arquivo de log', { filePath, error: error.message });
    throw error;
  }
};

/**
 * Remove arquivos de log antigos
 */
const cleanOldLogs = async () => {
  try {
    if (!fs.existsSync(LOG_CONFIG.logDir)) {
      logger.warn('Diretório de logs não encontrado', { logDir: LOG_CONFIG.logDir });
      return;
    }

    const files = await readdir(LOG_CONFIG.logDir);
    let removedCount = 0;
    
    for (const file of files) {
      const filePath = path.join(LOG_CONFIG.logDir, file);
      const stats = await stat(filePath);
      
      if (!stats.isFile()) continue;
      
      // Determinar tipo de log e retenção
      let retentionDays = LOG_CONFIG.retentionDays.app; // padrão
      
      if (file.includes('error')) {
        retentionDays = LOG_CONFIG.retentionDays.error;
      } else if (file.includes('access')) {
        retentionDays = LOG_CONFIG.retentionDays.access;
      } else if (file.includes('audit')) {
        retentionDays = LOG_CONFIG.retentionDays.audit;
      }
      
      if (shouldRemoveFile(filePath, retentionDays)) {
        await unlink(filePath);
        removedCount++;
        logger.info('Arquivo de log antigo removido', { file: filePath, age: retentionDays });
      }
    }
    
    logger.info('Limpeza de logs concluída', { removedFiles: removedCount });
  } catch (error) {
    logger.error('Erro durante limpeza de logs', { error: error.message });
  }
};

/**
 * Rotaciona arquivos de log grandes
 */
const rotateOversizedLogs = async () => {
  try {
    const logFiles = {
      app: path.join(LOG_CONFIG.logDir, 'app.log'),
      error: path.join(LOG_CONFIG.logDir, 'error.log'),
      access: path.join(LOG_CONFIG.logDir, 'access.log'),
      audit: path.join(LOG_CONFIG.logDir, 'audit.log')
    };
    
    let rotatedCount = 0;
    
    for (const [type, filePath] of Object.entries(logFiles)) {
      if (fs.existsSync(filePath)) {
        const maxSize = LOG_CONFIG.maxFileSize[type];
        
        if (shouldRotateFile(filePath, maxSize)) {
          await rotateLogFile(filePath);
          rotatedCount++;
        }
      }
    }
    
    logger.info('Rotação de logs concluída', { rotatedFiles: rotatedCount });
  } catch (error) {
    logger.error('Erro durante rotação de logs', { error: error.message });
  }
};

/**
 * Comprime logs antigos (simulação - em produção usar gzip)
 */
const compressOldLogs = async () => {
  try {
    const files = await readdir(LOG_CONFIG.logDir);
    let compressedCount = 0;
    
    for (const file of files) {
      const filePath = path.join(LOG_CONFIG.logDir, file);
      const stats = await stat(filePath);
      
      if (!stats.isFile() || file.endsWith('.gz')) continue;
      
      const fileAge = (Date.now() - stats.mtime.getTime()) / (1000 * 60 * 60 * 24);
      
      if (fileAge > LOG_CONFIG.compressAfterDays && !file.includes(new Date().toISOString().split('T')[0])) {
        // Em produção, usar gzip aqui
        logger.info('Arquivo marcado para compressão', { file: filePath, age: Math.round(fileAge) });
        compressedCount++;
      }
    }
    
    logger.info('Compressão de logs concluída', { markedFiles: compressedCount });
  } catch (error) {
    logger.error('Erro durante compressão de logs', { error: error.message });
  }
};

/**
 * Gera relatório de uso de logs
 */
const generateLogReport = async () => {
  try {
    if (!fs.existsSync(LOG_CONFIG.logDir)) {
      return { error: 'Diretório de logs não encontrado' };
    }

    const files = await readdir(LOG_CONFIG.logDir);
    const report = {
      totalFiles: 0,
      totalSize: 0,
      filesByType: {},
      oldestFile: null,
      newestFile: null,
      largestFile: null
    };
    
    let oldestTime = Date.now();
    let newestTime = 0;
    let largestSize = 0;
    
    for (const file of files) {
      const filePath = path.join(LOG_CONFIG.logDir, file);
      const stats = await stat(filePath);
      
      if (!stats.isFile()) continue;
      
      report.totalFiles++;
      report.totalSize += stats.size;
      
      // Classificar por tipo
      let type = 'other';
      if (file.includes('error')) type = 'error';
      else if (file.includes('access')) type = 'access';
      else if (file.includes('audit')) type = 'audit';
      else if (file.includes('app')) type = 'app';
      
      if (!report.filesByType[type]) {
        report.filesByType[type] = { count: 0, size: 0 };
      }
      report.filesByType[type].count++;
      report.filesByType[type].size += stats.size;
      
      // Arquivo mais antigo
      if (stats.mtime.getTime() < oldestTime) {
        oldestTime = stats.mtime.getTime();
        report.oldestFile = { name: file, date: stats.mtime };
      }
      
      // Arquivo mais novo
      if (stats.mtime.getTime() > newestTime) {
        newestTime = stats.mtime.getTime();
        report.newestFile = { name: file, date: stats.mtime };
      }
      
      // Arquivo maior
      if (stats.size > largestSize) {
        largestSize = stats.size;
        report.largestFile = { name: file, size: stats.size };
      }
    }
    
    // Converter tamanhos para MB
    report.totalSizeMB = Math.round(report.totalSize / (1024 * 1024) * 100) / 100;
    
    for (const type in report.filesByType) {
      report.filesByType[type].sizeMB = Math.round(report.filesByType[type].size / (1024 * 1024) * 100) / 100;
    }
    
    if (report.largestFile) {
      report.largestFile.sizeMB = Math.round(report.largestFile.size / (1024 * 1024) * 100) / 100;
    }
    
    return report;
  } catch (error) {
    logger.error('Erro ao gerar relatório de logs', { error: error.message });
    return { error: error.message };
  }
};

/**
 * Executa manutenção completa dos logs
 */
const performLogMaintenance = async () => {
  logger.info('Iniciando manutenção de logs');
  
  try {
    // 1. Rotacionar arquivos grandes
    await rotateOversizedLogs();
    
    // 2. Comprimir logs antigos
    await compressOldLogs();
    
    // 3. Limpar logs muito antigos
    await cleanOldLogs();
    
    // 4. Gerar relatório
    const report = await generateLogReport();
    logger.info('Manutenção de logs concluída', { report });
    
    return { success: true, report };
  } catch (error) {
    logger.error('Erro durante manutenção de logs', { error: error.message });
    return { success: false, error: error.message };
  }
};

// Executar se chamado diretamente
if (require.main === module) {
  performLogMaintenance()
    .then(result => {
      console.log('Manutenção concluída:', result);
      process.exit(0);
    })
    .catch(error => {
      console.error('Erro na manutenção:', error);
      process.exit(1);
    });
}

module.exports = {
  cleanOldLogs,
  rotateOversizedLogs,
  compressOldLogs,
  generateLogReport,
  performLogMaintenance,
  LOG_CONFIG
};