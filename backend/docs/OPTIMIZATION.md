# Guia de Otimização do Sistema CRM

Este documento descreve as funcionalidades de otimização implementadas no sistema CRM.

## Scripts Disponíveis

### 1. Otimização do Banco de Dados (`scripts/optimizeDatabase.js`)

**Funcionalidades:**
- Criação de índices otimizados para todas as coleções
- Análise de performance de queries
- Configuração do profiler do MongoDB
- Limpeza de dados antigos
- Compactação de coleções
- Relatório de estatísticas do banco

**Como usar:**
```bash
node scripts/optimizeDatabase.js
```

**Índices criados:**
- **Users**: email, role, isActive, createdAt
- **Oportunidades**: status, cliente, dataInicio/dataFim, criadoPor, medicosIndicados
- **Médicos**: especialidade, cidade, isActive, rating
- **Clientes**: isActive, createdAt
- **AuditLogs**: action, userId, createdAt
- **AdminUsers**: email, role, isActive

### 2. Sistema de Cache Redis (`middleware/cache.js`)

**Funcionalidades:**
- Cache automático para queries frequentes
- Cache específico para dashboard, listas e relatórios
- Invalidação inteligente de cache
- Estatísticas de uso do cache

**Middlewares disponíveis:**
- `dashboardCache`: Cache de 5 minutos para dados do dashboard
- `listCache`: Cache de 10 minutos para listas
- `reportCache`: Cache de 30 minutos para relatórios

**Funções de cache:**
- `queryCache.find()`: Cache para consultas find
- `queryCache.count()`: Cache para contagens
- `queryCache.aggregate()`: Cache para agregações

**Como usar:**
```javascript
// Em rotas
router.get('/stats', protect, dashboardCache, getDashboardStats);

// Em controllers
const users = await queryCache.find('users', User, {}, { ttl: 300 });
```

### 3. Sistema de Backup (`scripts/backup.js`)

**Funcionalidades:**
- Backup completo do banco de dados
- Compressão automática
- Retenção configurável
- Verificação de integridade
- Restauração de backups

**Comandos disponíveis:**
```bash
# Criar backup
node scripts/backup.js create

# Listar backups
node scripts/backup.js list

# Limpar backups antigos
node scripts/backup.js cleanup

# Restaurar backup
node scripts/backup.js restore <nome_backup>

# Verificar backup
node scripts/backup.js verify <nome_backup>
```

**Configurações:**
- Retenção: 30 dias
- Tamanho máximo: 1GB por backup
- Compressão: Gzip automática

### 4. Agendador de Tarefas (`scripts/scheduler.js`)

**Funcionalidades:**
- Backup automático diário (02:00)
- Limpeza semanal de backups (03:00 domingo)
- Otimização mensal do banco (01:00 dia 1)
- Limpeza diária de cache (04:00)
- Relatório semanal de status (09:00 segunda)

**Comandos disponíveis:**
```bash
# Iniciar agendador
node scripts/scheduler.js start

# Executar tarefas manualmente
node scripts/scheduler.js backup
node scripts/scheduler.js cleanup
node scripts/scheduler.js optimize
node scripts/scheduler.js cache-cleanup
node scripts/scheduler.js report
```

## Configuração do Redis

### Instalação
```bash
npm install redis
```

### Configuração
O Redis é inicializado automaticamente no `server.js`. Configure as variáveis de ambiente:

```env
REDIS_URL=redis://localhost:6379
REDIS_PASSWORD=sua_senha (opcional)
```

## Monitoramento de Performance

### Profiler do MongoDB
O sistema configura automaticamente o profiler para capturar queries que demoram mais de 100ms:

```javascript
// Visualizar queries lentas
db.system.profile.find().sort({ts: -1}).limit(10)
```

### Estatísticas de Cache
```javascript
const stats = await getCacheStats();
console.log('Hit rate:', stats.hitRate);
console.log('Memória usada:', stats.memoryUsage);
```

## Melhores Práticas

### 1. Uso de Índices
- Sempre use índices para campos de busca frequente
- Monitore o uso de índices regularmente
- Remova índices não utilizados

### 2. Cache
- Use TTL apropriado para cada tipo de dado
- Invalide cache após operações de escrita
- Monitore hit rate do cache

### 3. Backup
- Execute backups regulares
- Teste restaurações periodicamente
- Monitore espaço em disco

### 4. Monitoramento
- Acompanhe logs de performance
- Configure alertas para queries lentas
- Monitore uso de memória e CPU

## Troubleshooting

### Problemas Comuns

1. **Redis não conecta**
   - Verifique se o Redis está rodando
   - Confirme as configurações de conexão
   - Verifique firewall e portas

2. **Backup falha**
   - Verifique se mongodump está instalado
   - Confirme permissões de escrita
   - Verifique espaço em disco

3. **Queries lentas**
   - Analise o profiler do MongoDB
   - Verifique se índices estão sendo usados
   - Otimize queries complexas

4. **Cache não funciona**
   - Verifique conexão com Redis
   - Confirme TTL configurado
   - Verifique logs de erro

## Logs e Monitoramento

Todos os scripts geram logs detalhados usando Winston:

```bash
# Visualizar logs
tail -f logs/combined.log

# Filtrar por nível
grep "error" logs/combined.log
grep "info" logs/combined.log
```

## Configurações Avançadas

### Ajuste de Performance
```javascript
// Configurações do MongoDB
maxPoolSize: 10
serverSelectionTimeoutMS: 5000
socketTimeoutMS: 45000

// Configurações do Redis
maxRetriesPerRequest: 3
retryDelayOnFailover: 100
```

### Monitoramento Personalizado
```javascript
// Adicionar métricas customizadas
const metrics = {
  queriesPerSecond: 0,
  cacheHitRate: 0,
  averageResponseTime: 0
};
```

Este sistema de otimização garante alta performance, disponibilidade e confiabilidade do CRM.