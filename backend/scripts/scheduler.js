const cron = require('node-cron');
const { logger } = require('../utils/logger');
const { createBackup, cleanupOldBackups } = require('./backup');
const { optimizeDatabase } = require('./optimizeDatabase');
const { clearAllCache, getCacheStats } = require('../middleware/cache');
require('dotenv').config();

// Configurações de agendamento
const SCHEDULES = {
  // Backup diário às 2:00 AM
  dailyBackup: process.env.BACKUP_SCHEDULE || '0 2 * * *',
  
  // Limpeza de backups antigos semanalmente (domingo às 3:00 AM)
  weeklyCleanup: process.env.CLEANUP_SCHEDULE || '0 3 * * 0',
  
  // Otimização do banco mensalmente (primeiro dia do mês às 1:00 AM)
  monthlyOptimization: process.env.OPTIMIZATION_SCHEDULE || '0 1 1 * *',
  
  // Limpeza de cache diariamente às 4:00 AM
  dailyCacheCleanup: process.env.CACHE_CLEANUP_SCHEDULE || '0 4 * * *',
  
  // Relatório de status semanal (segunda às 9:00 AM)
  weeklyReport: process.env.REPORT_SCHEDULE || '0 9 * * 1'
};

// Função para backup automático
const scheduledBackup = async () => {
  try {
    logger.info('🕐 Iniciando backup automático agendado...');
    
    const result = await createBackup({
      type: 'scheduled',
      automated: true
    });
    
    logger.info('✅ Backup automático concluído:', {
      nome: result.backupName,
      tamanho: `${Math.round(result.backupSize / 1024 / 1024)}MB`,
      duracao: `${Math.round(result.duration / 1000)}s`
    });
    
    // Enviar notificação de sucesso (se configurado)
    await sendNotification('backup_success', {
      backupName: result.backupName,
      size: result.backupSize,
      duration: result.duration
    });
    
  } catch (error) {
    logger.error('❌ Erro no backup automático:', error);
    
    // Enviar notificação de erro
    await sendNotification('backup_error', {
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
};

// Função para limpeza automática de backups antigos
const scheduledCleanup = async () => {
  try {
    logger.info('🧹 Iniciando limpeza automática de backups...');
    
    const result = await cleanupOldBackups();
    
    logger.info('✅ Limpeza automática concluída:', {
      removidos: result.removedCount,
      espacoLiberado: `${Math.round(result.freedSpace / 1024 / 1024)}MB`
    });
    
    await sendNotification('cleanup_success', result);
    
  } catch (error) {
    logger.error('❌ Erro na limpeza automática:', error);
    await sendNotification('cleanup_error', { error: error.message });
  }
};

// Função para otimização automática do banco
const scheduledOptimization = async () => {
  try {
    logger.info('⚡ Iniciando otimização automática do banco...');
    
    await optimizeDatabase();
    
    logger.info('✅ Otimização automática concluída');
    await sendNotification('optimization_success', {
      timestamp: new Date().toISOString()
    });
    
  } catch (error) {
    logger.error('❌ Erro na otimização automática:', error);
    await sendNotification('optimization_error', { error: error.message });
  }
};

// Função para limpeza automática de cache
const scheduledCacheCleanup = async () => {
  try {
    logger.info('🗑️ Iniciando limpeza automática de cache...');
    
    const statsBefore = await getCacheStats();
    await clearAllCache();
    const statsAfter = await getCacheStats();
    
    logger.info('✅ Cache limpo automaticamente:', {
      chavesBefore: statsBefore.totalKeys || 0,
      chavesAfter: statsAfter.totalKeys || 0
    });
    
  } catch (error) {
    logger.error('❌ Erro na limpeza de cache:', error);
  }
};

// Função para relatório semanal de status
const weeklyStatusReport = async () => {
  try {
    logger.info('📊 Gerando relatório semanal de status...');
    
    const mongoose = require('mongoose');
    const { listBackups } = require('./backup');
    
    // Conectar ao banco se necessário
    if (mongoose.connection.readyState !== 1) {
      await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/crm_tese');
    }
    
    const db = mongoose.connection.db;
    
    // Coletar estatísticas
    const [backups, cacheStats, dbStats] = await Promise.all([
      listBackups(),
      getCacheStats(),
      db.stats()
    ]);
    
    const report = {
      timestamp: new Date().toISOString(),
      database: {
        collections: dbStats.collections,
        documents: dbStats.objects,
        dataSize: `${Math.round(dbStats.dataSize / 1024 / 1024)}MB`,
        storageSize: `${Math.round(dbStats.storageSize / 1024 / 1024)}MB`,
        indexes: dbStats.indexes
      },
      backups: {
        total: backups.length,
        latest: backups[0] ? {
          name: backups[0].name,
          created: backups[0].created,
          size: `${Math.round(backups[0].size / 1024 / 1024)}MB`
        } : null,
        totalSize: `${Math.round(backups.reduce((sum, b) => sum + b.size, 0) / 1024 / 1024)}MB`
      },
      cache: {
        connected: cacheStats.connected,
        totalKeys: cacheStats.totalKeys || 0
      }
    };
    
    logger.info('📈 Relatório semanal:', report);
    
    await sendNotification('weekly_report', report);
    
  } catch (error) {
    logger.error('❌ Erro ao gerar relatório semanal:', error);
  }
};

// Função para enviar notificações (placeholder)
const sendNotification = async (type, data) => {
  try {
    // Aqui você pode implementar diferentes tipos de notificação:
    // - Email
    // - Slack
    // - Discord
    // - Webhook
    // - SMS
    
    const notifications = {
      backup_success: `✅ Backup automático concluído: ${data.backupName}`,
      backup_error: `❌ Erro no backup automático: ${data.error}`,
      cleanup_success: `🧹 Limpeza concluída: ${data.removedCount} backups removidos`,
      cleanup_error: `❌ Erro na limpeza: ${data.error}`,
      optimization_success: `⚡ Otimização do banco concluída`,
      optimization_error: `❌ Erro na otimização: ${data.error}`,
      weekly_report: `📊 Relatório semanal disponível`
    };
    
    const message = notifications[type] || `Notificação: ${type}`;
    
    // Log da notificação
    logger.info(`📢 Notificação [${type}]: ${message}`);
    
    // Implementar envio real de notificação aqui
    // Exemplo: await emailService.send(message, data);
    // Exemplo: await slackService.send(message, data);
    
  } catch (error) {
    logger.error('Erro ao enviar notificação:', error);
  }
};

// Função para inicializar todos os agendamentos
const initializeScheduler = () => {
  logger.info('🕐 Inicializando agendador de tarefas...');
  
  // Backup diário
  cron.schedule(SCHEDULES.dailyBackup, scheduledBackup, {
    scheduled: true,
    timezone: process.env.TIMEZONE || 'America/Sao_Paulo'
  });
  logger.info(`✓ Backup diário agendado: ${SCHEDULES.dailyBackup}`);
  
  // Limpeza semanal
  cron.schedule(SCHEDULES.weeklyCleanup, scheduledCleanup, {
    scheduled: true,
    timezone: process.env.TIMEZONE || 'America/Sao_Paulo'
  });
  logger.info(`✓ Limpeza semanal agendada: ${SCHEDULES.weeklyCleanup}`);
  
  // Otimização mensal
  cron.schedule(SCHEDULES.monthlyOptimization, scheduledOptimization, {
    scheduled: true,
    timezone: process.env.TIMEZONE || 'America/Sao_Paulo'
  });
  logger.info(`✓ Otimização mensal agendada: ${SCHEDULES.monthlyOptimization}`);
  
  // Limpeza de cache diária
  cron.schedule(SCHEDULES.dailyCacheCleanup, scheduledCacheCleanup, {
    scheduled: true,
    timezone: process.env.TIMEZONE || 'America/Sao_Paulo'
  });
  logger.info(`✓ Limpeza de cache diária agendada: ${SCHEDULES.dailyCacheCleanup}`);
  
  // Relatório semanal
  cron.schedule(SCHEDULES.weeklyReport, weeklyStatusReport, {
    scheduled: true,
    timezone: process.env.TIMEZONE || 'America/Sao_Paulo'
  });
  logger.info(`✓ Relatório semanal agendado: ${SCHEDULES.weeklyReport}`);
  
  logger.info('✅ Agendador inicializado com sucesso!');
};

// Função para parar todos os agendamentos
const stopScheduler = () => {
  logger.info('🛑 Parando agendador de tarefas...');
  cron.getTasks().forEach(task => task.stop());
  logger.info('✅ Agendador parado');
};

// Função para obter status dos agendamentos
const getSchedulerStatus = () => {
  const tasks = cron.getTasks();
  return {
    totalTasks: tasks.size,
    schedules: SCHEDULES,
    nextExecutions: {
      dailyBackup: getNextExecution(SCHEDULES.dailyBackup),
      weeklyCleanup: getNextExecution(SCHEDULES.weeklyCleanup),
      monthlyOptimization: getNextExecution(SCHEDULES.monthlyOptimization),
      dailyCacheCleanup: getNextExecution(SCHEDULES.dailyCacheCleanup),
      weeklyReport: getNextExecution(SCHEDULES.weeklyReport)
    }
  };
};

// Função auxiliar para calcular próxima execução
const getNextExecution = (cronExpression) => {
  try {
    const task = cron.schedule(cronExpression, () => {}, { scheduled: false });
    // Esta é uma implementação simplificada
    // Em produção, você pode usar uma biblioteca como 'cron-parser'
    return 'Calculando...';
  } catch (error) {
    return 'Erro ao calcular';
  }
};

// Executar tarefas manuais se chamado diretamente
if (require.main === module) {
  const command = process.argv[2];
  
  switch (command) {
    case 'backup':
      scheduledBackup().then(() => process.exit(0)).catch(() => process.exit(1));
      break;
    case 'cleanup':
      scheduledCleanup().then(() => process.exit(0)).catch(() => process.exit(1));
      break;
    case 'optimize':
      scheduledOptimization().then(() => process.exit(0)).catch(() => process.exit(1));
      break;
    case 'cache-cleanup':
      scheduledCacheCleanup().then(() => process.exit(0)).catch(() => process.exit(1));
      break;
    case 'report':
      weeklyStatusReport().then(() => process.exit(0)).catch(() => process.exit(1));
      break;
    case 'start':
      initializeScheduler();
      // Manter o processo rodando
      process.on('SIGINT', () => {
        stopScheduler();
        process.exit(0);
      });
      break;
    default:
      console.log('Comandos disponíveis:');
      console.log('  node scheduler.js backup    - Executar backup manual');
      console.log('  node scheduler.js cleanup   - Executar limpeza manual');
      console.log('  node scheduler.js optimize  - Executar otimização manual');
      console.log('  node scheduler.js cache-cleanup - Limpar cache manual');
      console.log('  node scheduler.js report    - Gerar relatório manual');
      console.log('  node scheduler.js start     - Iniciar agendador');
  }
}

module.exports = {
  initializeScheduler,
  stopScheduler,
  getSchedulerStatus,
  scheduledBackup,
  scheduledCleanup,
  scheduledOptimization,
  scheduledCacheCleanup,
  weeklyStatusReport,
  SCHEDULES
};