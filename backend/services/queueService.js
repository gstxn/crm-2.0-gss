const Queue = require('bull');
const whatsappService = require('./whatsappService');
const MedicoDisparo = require('../models/MedicoDisparo');
const Template = require('../models/Template');
const DisparoLog = require('../models/DisparoLog');
const { advancedRateLimiter } = require('../middleware/rateLimiter');

class QueueService {
  constructor() {
    this.redisAvailable = false;
    this.whatsappQueue = null;
    this.bulkQueue = null;
    
    // Tentar inicializar Redis
    this.initializeQueues();
  }
  
  async initializeQueues() {
    // Verificar se Redis está habilitado
    if (process.env.REDIS_ENABLED === 'false') {
      console.log('Redis desabilitado - Modo direto ativado');
      this.redisAvailable = false;
      this.whatsappQueue = null;
      this.bulkQueue = null;
      return;
    }
    
    try {
      // Configurar Redis (usar configuração local por padrão)
      const redisConfig = {
        host: process.env.REDIS_HOST || 'localhost',
        port: process.env.REDIS_PORT || 6379,
        password: process.env.REDIS_PASSWORD || undefined,
        maxRetriesPerRequest: 1,
        retryDelayOnFailover: 100,
        lazyConnect: true
      };

      // Criar filas
      this.whatsappQueue = new Queue('whatsapp messages', {
        redis: redisConfig,
        defaultJobOptions: {
          removeOnComplete: 100, // Manter apenas os últimos 100 jobs completos
          removeOnFail: 50,      // Manter apenas os últimos 50 jobs falhados
          attempts: 3,           // Tentar 3 vezes em caso de falha
          backoff: {
            type: 'exponential',
            delay: 2000
          }
        }
      });

      this.bulkQueue = new Queue('bulk dispatch', {
        redis: redisConfig,
        defaultJobOptions: {
          removeOnComplete: 50,
          removeOnFail: 25,
          attempts: 2,
          backoff: {
            type: 'exponential',
            delay: 5000
          }
        }
      });

      // Testar conexão
      await this.whatsappQueue.isReady();
      this.redisAvailable = true;
      console.log('Redis conectado - Filas ativadas');
      
      this.setupProcessors();
      this.setupEventListeners();
      this.startQueueMonitoring();
    } catch (error) {
      console.log('Redis não disponível - Modo direto ativado:', error.message);
      this.redisAvailable = false;
      this.whatsappQueue = null;
      this.bulkQueue = null;
    }
  }

  setupProcessors() {
    // Processador para mensagens individuais
    this.whatsappQueue.process('send-message', async (job) => {
      const { contact, message, templateId, disparoId } = job.data;
      
      try {
        console.log(`Processing message for ${contact.nome} (${contact.telefone})`);
        
        // Verificar rate limit antes de processar
        const phoneLimit = await advancedRateLimiter.checkPhoneLimit(contact.telefone, 'hour');
        if (!phoneLimit.allowed) {
          console.log(`Rate limit excedido para ${contact.telefone}, reagendando job`);
          throw new Error(`Rate limit excedido. Tentativas restantes: ${phoneLimit.remaining}`);
        }
        
        // Criar log de disparo
        let log = null;
        if (disparoId && contact._id) {
          log = DisparoLog.criarLog({
            disparoId: disparoId,
            medicoId: contact._id,
            telefone: contact.telefone,
            nome: contact.nome || 'Contato',
            templateId: templateId,
            templateNome: job.data.templateNome,
            mensagem: message,
            origem: 'bulk',
            usuarioId: job.data.usuarioId
          });
          await log.save();
        }
        
        const result = await whatsappService.sendMessage(
          contact.telefone,
          message,
          null,
          {
            disparoId: disparoId,
            medicoId: contact._id
          }
        );

        // Atualizar status no banco
        await this.updateContactStatus(contact._id, {
          status: result.success ? 'enviado' : 'falha',
          mensagemId: result.messageId,
          erro: result.error,
          dataEnvio: result.timestamp,
          disparoId
        });

        return {
          contactId: contact._id,
          success: result.success,
          messageId: result.messageId,
          error: result.error
        };
      } catch (error) {
        console.error(`Error processing message for ${contact.nome}:`, error);
        
        // Marcar log como falha se existir
        if (disparoId && contact._id) {
          try {
            const log = await DisparoLog.findOne({ 
              disparoId: disparoId, 
              medicoId: contact._id 
            });
            
            if (log) {
              await log.marcarComoFalha({
                codigo: error.code || 'UNKNOWN',
                mensagem: error.message,
                detalhes: error
              });
            }
          } catch (logError) {
            console.error('Erro ao atualizar log de falha:', logError);
          }
        }
        
        // Atualizar status de falha
        await this.updateContactStatus(contact._id, {
          status: 'falha',
          erro: error.message,
          dataEnvio: new Date(),
          disparoId
        });
        
        throw error;
      }
    });

    // Processador para disparos em massa
    this.bulkQueue.process('bulk-dispatch', async (job) => {
      const { templateId, contacts, disparoId, options } = job.data;
      
      try {
        console.log(`Processing bulk dispatch for ${contacts.length} contacts`);
        
        // Buscar template
        const template = await Template.findById(templateId);
        if (!template) {
          throw new Error('Template não encontrado');
        }

        const results = [];
        const delay = options.delay || 3000; // 3 segundos entre mensagens
        
        // Processar contatos em lotes
        for (let i = 0; i < contacts.length; i++) {
          const contact = contacts[i];
          
          // Personalizar mensagem
          const personalizedMessage = this.personalizeMessage(template.conteudo, contact);
          
          // Adicionar job individual na fila
          const messageJob = await this.whatsappQueue.add('send-message', {
            contact,
            message: personalizedMessage,
            templateId,
            disparoId
          }, {
            delay: i * delay, // Delay progressivo
            priority: 10 - Math.floor(i / 100) // Prioridade decrescente por lote
          });

          results.push({
            contactId: contact._id,
            jobId: messageJob.id,
            scheduledFor: new Date(Date.now() + (i * delay))
          });
        }

        return {
          disparoId,
          totalContacts: contacts.length,
          jobsCreated: results.length,
          estimatedCompletion: new Date(Date.now() + (contacts.length * delay))
        };
      } catch (error) {
        console.error('Error processing bulk dispatch:', error);
        throw error;
      }
    });
  }

  setupEventListeners() {
    // Eventos da fila de mensagens
    this.whatsappQueue.on('completed', (job, result) => {
      console.log(`Message job ${job.id} completed:`, result);
    });

    this.whatsappQueue.on('failed', (job, err) => {
      console.error(`Message job ${job.id} failed:`, err.message);
    });

    this.whatsappQueue.on('stalled', (job) => {
      console.warn(`Message job ${job.id} stalled`);
    });

    // Eventos da fila de disparo em massa
    this.bulkQueue.on('completed', (job, result) => {
      console.log(`Bulk dispatch job ${job.id} completed:`, result);
    });

    this.bulkQueue.on('failed', (job, err) => {
      console.error(`Bulk dispatch job ${job.id} failed:`, err.message);
    });
  }

  async addBulkDispatch(templateId, contacts, options = {}) {
    const disparoId = this.generateDisparoId();
    
    const job = await this.bulkQueue.add('bulk-dispatch', {
      templateId,
      contacts,
      disparoId,
      options: {
        delay: options.delay || 3000,
        batchSize: options.batchSize || 50,
        ...options
      }
    }, {
      priority: 1 // Alta prioridade para disparos em massa
    });

    return {
      jobId: job.id,
      disparoId,
      estimatedStart: new Date(),
      totalContacts: contacts.length
    };
  }

  async addSingleMessage(contact, message, templateId = null) {
    const disparoId = this.generateDisparoId();
    
    if (!this.redisAvailable) {
      // Processar diretamente quando Redis não está disponível
      console.log('Redis indisponível - processando mensagem diretamente');
      try {
        const result = await whatsappService.sendMessage(
          contact.telefone,
          message,
          null,
          {
            disparoId: disparoId,
            medicoId: contact._id
          }
        );
        
        return {
          jobId: `direct-${disparoId}`,
          disparoId,
          scheduledFor: new Date(),
          processed: true,
          result
        };
      } catch (error) {
        console.error('Erro ao processar mensagem diretamente:', error);
        return {
          jobId: `direct-${disparoId}`,
          disparoId,
          scheduledFor: new Date(),
          processed: true,
          error: error.message
        };
      }
    }
    
    const job = await this.whatsappQueue.add('send-message', {
      contact,
      message,
      templateId,
      disparoId
    });

    return {
      jobId: job.id,
      disparoId,
      scheduledFor: new Date()
    };
  }

  async getQueueStats() {
    if (!this.redisAvailable) {
      return {
        whatsapp: {
          waiting: 0,
          active: 0,
          completed: 0,
          failed: 0,
          delayed: 0
        },
        bulk: {
          waiting: 0,
          active: 0,
          completed: 0,
          failed: 0
        },
        mode: 'direct'
      };
    }
    
    const whatsappStats = {
      waiting: await this.whatsappQueue.getWaiting(),
      active: await this.whatsappQueue.getActive(),
      completed: await this.whatsappQueue.getCompleted(),
      failed: await this.whatsappQueue.getFailed(),
      delayed: await this.whatsappQueue.getDelayed()
    };

    const bulkStats = {
      waiting: await this.bulkQueue.getWaiting(),
      active: await this.bulkQueue.getActive(),
      completed: await this.bulkQueue.getCompleted(),
      failed: await this.bulkQueue.getFailed()
    };

    return {
      whatsapp: {
        waiting: whatsappStats.waiting.length,
        active: whatsappStats.active.length,
        completed: whatsappStats.completed.length,
        failed: whatsappStats.failed.length,
        delayed: whatsappStats.delayed.length
      },
      bulk: {
        waiting: bulkStats.waiting.length,
        active: bulkStats.active.length,
        completed: bulkStats.completed.length,
        failed: bulkStats.failed.length
      },
      mode: 'queue'
    };
  }

  async getJobStatus(jobId, queueType = 'whatsapp') {
    if (!this.redisAvailable) {
      // Para jobs processados diretamente
      if (jobId.startsWith('direct-')) {
        return {
          id: jobId,
          state: 'completed',
          createdAt: new Date(),
          processedOn: new Date(),
          finishedOn: new Date(),
          mode: 'direct'
        };
      }
      return null;
    }
    
    const queue = queueType === 'bulk' ? this.bulkQueue : this.whatsappQueue;
    const job = await queue.getJob(jobId);
    
    if (!job) {
      return null;
    }

    return {
      id: job.id,
      data: job.data,
      progress: job.progress(),
      state: await job.getState(),
      createdAt: new Date(job.timestamp),
      processedOn: job.processedOn ? new Date(job.processedOn) : null,
      finishedOn: job.finishedOn ? new Date(job.finishedOn) : null,
      failedReason: job.failedReason,
      returnValue: job.returnvalue,
      mode: 'queue'
    };
  }

  async pauseQueue(queueType = 'whatsapp') {
    if (!this.redisAvailable) {
      console.log(`Redis indisponível - não é possível pausar fila ${queueType}`);
      return { success: false, message: 'Redis não disponível' };
    }
    
    const queue = queueType === 'bulk' ? this.bulkQueue : this.whatsappQueue;
    await queue.pause();
    console.log(`${queueType} queue paused`);
    return { success: true };
  }

  async resumeQueue(queueType = 'whatsapp') {
    if (!this.redisAvailable) {
      console.log(`Redis indisponível - não é possível retomar fila ${queueType}`);
      return { success: false, message: 'Redis não disponível' };
    }
    
    const queue = queueType === 'bulk' ? this.bulkQueue : this.whatsappQueue;
    await queue.resume();
    console.log(`${queueType} queue resumed`);
    return { success: true };
  }

  async clearQueue(queueType = 'whatsapp', state = 'completed') {
    if (!this.redisAvailable) {
      console.log(`Redis indisponível - não é possível limpar fila ${queueType}`);
      return { success: false, message: 'Redis não disponível' };
    }
    const queue = queueType === 'bulk' ? this.bulkQueue : this.whatsappQueue;
    
    switch (state) {
      case 'completed':
        await queue.clean(0, 'completed');
        break;
      case 'failed':
        await queue.clean(0, 'failed');
        break;
      case 'waiting':
        await queue.clean(0, 'waiting');
        break;
      case 'all':
        await queue.clean(0, 'completed');
        await queue.clean(0, 'failed');
        await queue.clean(0, 'waiting');
        break;
    }
    
    console.log(`${queueType} queue ${state} jobs cleared`);
  }

  personalizeMessage(template, contact) {
    let message = template;
    
    // Substituir variáveis no template
    const replacements = {
      '{{nome}}': contact.nome || '',
      '{{especialidade}}': contact.especialidade || '',
      '{{cidade}}': contact.cidade || '',
      '{{estado}}': contact.estado || '',
      '{{telefone}}': contact.telefone || '',
      '{{email}}': contact.email || ''
    };

    Object.keys(replacements).forEach(key => {
      message = message.replace(new RegExp(key, 'g'), replacements[key]);
    });
    
    return message;
  }

  async updateContactStatus(contactId, statusData) {
    try {
      await MedicoDisparo.findByIdAndUpdate(contactId, {
        $set: {
          statusDisparo: statusData.status,
          mensagemId: statusData.mensagemId,
          erroDisparo: statusData.erro,
          dataUltimoDisparo: statusData.dataEnvio,
          disparoId: statusData.disparoId
        }
      });
    } catch (error) {
      console.error('Error updating contact status:', error);
    }
  }

  generateDisparoId() {
    return `disparo_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  // Configurar rate limiting dinâmico baseado na carga da fila
  async adjustProcessingRate() {
    const stats = await this.getQueueStats();
    const totalPending = stats.whatsapp.waiting + stats.whatsapp.delayed;
    
    let newDelay = 3000; // delay padrão
    
    if (totalPending > 1000) {
      newDelay = 8000; // 8 segundos para filas muito grandes
    } else if (totalPending > 500) {
      newDelay = 5000; // 5 segundos para filas grandes
    } else if (totalPending > 100) {
      newDelay = 3000; // 3 segundos para filas médias
    } else {
      newDelay = 2000; // 2 segundos para filas pequenas
    }
    
    console.log(`Rate ajustado: ${newDelay}ms (pendentes: ${totalPending})`);
    return newDelay;
  }

  // Monitorar saúde das filas e ajustar parâmetros
  async startQueueMonitoring() {
    setInterval(async () => {
      try {
        const stats = await this.getQueueStats();
        console.log('Queue Stats:', {
          whatsapp: `W:${stats.whatsapp.waiting} A:${stats.whatsapp.active} D:${stats.whatsapp.delayed}`,
          bulk: `W:${stats.bulk.waiting} A:${stats.bulk.active}`
        });
        
        // Verificar se há jobs travados
        if (stats.whatsapp.active > 10) {
          console.warn('Muitos jobs ativos na fila WhatsApp, possível travamento');
        }
        
        // Ajustar rate limiting baseado na carga
        await this.adjustProcessingRate();
        
      } catch (error) {
        console.error('Erro no monitoramento da fila:', error);
      }
    }, 30000); // Verificar a cada 30 segundos
  }

  async close() {
    await this.whatsappQueue.close();
    await this.bulkQueue.close();
    console.log('Queue service closed');
  }
}

module.exports = new QueueService();