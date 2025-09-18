# Configuração de CI/CD - Sistema CRM

## Visão Geral

Este documento descreve a configuração completa do pipeline de CI/CD para o sistema CRM, incluindo testes automatizados, builds, deploys e monitoramento.

## Estrutura do Pipeline

### 1. GitHub Actions Workflow

O pipeline está configurado em `.github/workflows/ci-cd.yml` e inclui:

- **Testes Backend**: Execução de testes unitários e de integração
- **Testes Frontend**: Testes de componentes React e build
- **Análise de Segurança**: Audit de dependências e CodeQL
- **Deploy Staging**: Deploy automático para ambiente de teste
- **Deploy Produção**: Deploy para produção após aprovação

### 2. Triggers do Pipeline

```yaml
on:
  push:
    branches: [ main, develop ]
  pull_request:
    branches: [ main ]
```

- **Push para `main`**: Executa pipeline completo + deploy produção
- **Push para `develop`**: Executa pipeline completo + deploy staging
- **Pull Request para `main`**: Executa apenas testes e validações

## Configuração Inicial

### 1. Secrets do GitHub

Configure os seguintes secrets no repositório GitHub:

```bash
# Vercel (para deploy do frontend)
VERCEL_TOKEN=your_vercel_token
VERCEL_ORG_ID=your_org_id
VERCEL_PROJECT_ID=your_project_id

# URLs da aplicação
REACT_APP_API_URL=https://api.yourapp.com/api
STAGING_API_URL=https://staging-api.yourapp.com/api
PRODUCTION_API_URL=https://api.yourapp.com/api

# Banco de dados (se necessário para testes)
MONGODB_URI_TEST=mongodb://localhost:27017/crm_test
JWT_SECRET=your_jwt_secret_for_tests
```

### 2. Configuração do Vercel

1. Instale o Vercel CLI:
```bash
npm i -g vercel
```

2. Faça login e configure o projeto:
```bash
vercel login
cd frontend
vercel
```

3. Obtenha os IDs necessários:
```bash
vercel project ls
```

### 3. Configuração do MongoDB Atlas (Produção)

1. Crie um cluster no MongoDB Atlas
2. Configure as variáveis de ambiente:
```bash
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/crm_production
```

## Scripts Disponíveis

### Backend

```json
{
  "test": "jest --runInBand",
  "test:watch": "jest --runInBand --watch",
  "test:coverage": "jest --runInBand --coverage",
  "test:ci": "jest --runInBand --ci --coverage --watchAll=false",
  "lint": "eslint . --ext .js",
  "build": "echo 'Backend build completed'"
}
```

### Frontend

```json
{
  "test": "react-scripts test",
  "test:ci": "react-scripts test --coverage --watchAll=false --ci",
  "test:coverage": "react-scripts test --coverage --watchAll=false",
  "build": "cross-env CI=false react-scripts build",
  "build:ci": "react-scripts build",
  "lint": "eslint src --ext .js,.jsx,.ts,.tsx"
}
```

## Ambientes

### Development
- **Branch**: `develop`
- **URL**: Configurada automaticamente pelo Vercel
- **Deploy**: Automático a cada push
- **Banco**: MongoDB local ou Atlas (staging)

### Staging
- **Branch**: `develop`
- **URL**: https://staging-yourapp.vercel.app
- **Deploy**: Automático após testes passarem
- **Banco**: MongoDB Atlas (staging database)

### Production
- **Branch**: `main`
- **URL**: https://yourapp.vercel.app
- **Deploy**: Automático após testes + aprovação manual
- **Banco**: MongoDB Atlas (production database)

## Docker Support

### Desenvolvimento Local

```bash
# Iniciar todos os serviços
docker-compose up -d

# Apenas desenvolvimento
docker-compose --profile development up -d

# Com monitoramento
docker-compose --profile monitoring up -d
```

### Produção

```bash
# Build da imagem
docker build -t crm-app .

# Executar com produção
docker-compose --profile production up -d
```

### Serviços Incluídos

- **MongoDB**: Banco de dados principal
- **Redis**: Cache e sessões
- **Backend**: API Node.js
- **Frontend**: Aplicação React (dev mode)
- **Nginx**: Reverse proxy (produção)
- **Prometheus**: Monitoramento (opcional)
- **Grafana**: Dashboards (opcional)

## Monitoramento e Logs

### Health Checks

- **Endpoint**: `GET /api/health`
- **Docker**: Configurado no `docker-compose.yml`
- **Vercel**: Configurado automaticamente

### Logs de Deploy

```bash
# Ver logs do GitHub Actions
gh run list
gh run view <run-id>

# Ver logs do Vercel
vercel logs <deployment-url>
```

### Métricas

- **Cobertura de Testes**: Enviada para Codecov
- **Performance**: Monitorada via Vercel Analytics
- **Erros**: Capturados via logs da aplicação

## Troubleshooting

### Falhas Comuns

1. **Testes falhando**:
   ```bash
   # Executar localmente
   npm test
   npm run test:coverage
   ```

2. **Build falhando**:
   ```bash
   # Verificar dependências
   npm audit
   npm run lint
   ```

3. **Deploy falhando**:
   ```bash
   # Verificar secrets
   # Verificar logs do Vercel
   vercel logs
   ```

### Debug do Pipeline

1. **Habilitar debug no GitHub Actions**:
   ```yaml
   env:
     ACTIONS_STEP_DEBUG: true
   ```

2. **Executar testes localmente**:
   ```bash
   # Backend
   cd backend
   npm run test:ci
   
   # Frontend
   cd frontend
   npm run test:ci
   ```

## Segurança

### Análises Automáticas

- **npm audit**: Verifica vulnerabilidades nas dependências
- **CodeQL**: Análise estática de código
- **Dependabot**: Atualizações automáticas de segurança

### Boas Práticas

1. **Secrets**: Nunca commitar secrets no código
2. **Dependências**: Manter sempre atualizadas
3. **Testes**: Cobertura mínima de 80%
4. **Linting**: Código deve passar no ESLint

## Comandos Úteis

```bash
# Executar pipeline localmente (act)
npm install -g @github/act
act

# Verificar status do deploy
vercel ls

# Rollback de deploy
vercel rollback <deployment-url>

# Logs em tempo real
vercel logs --follow

# Executar testes com cobertura
npm run test:coverage

# Build local para teste
npm run build
```

## Próximos Passos

1. **Configurar Codecov** para relatórios de cobertura
2. **Implementar testes E2E** com Cypress
3. **Configurar Sentry** para monitoramento de erros
4. **Adicionar notificações** Slack/Discord
5. **Implementar cache** de dependências mais eficiente

---

**Última atualização:** Janeiro 2025
**Versão:** 1.0.0