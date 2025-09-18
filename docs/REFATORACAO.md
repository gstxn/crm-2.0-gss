# Plano de Refatoração - CRM MERN Stack

## Inventário do Repositório

### Estrutura Atual
```
crm-tese/
├── backend/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/ (17 arquivos)
│   ├── services/
│   ├── utils/
│   ├── server.js
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── admin/
│   │   ├── components/
│   │   ├── pages/ (20+ arquivos)
│   │   ├── services/
│   │   └── styles/
│   └── package.json
└── arquivos de teste/debug na raiz
```

### Entry Points
- **Backend**: `server.js` (Express + Socket.IO)
- **Frontend**: `src/App.js` (React Router)

### Scripts NPM Identificados
- **Backend**: `npm run dev` (nodemon), `npm start`
- **Frontend**: `npm start`, `npm run build`

## Problemas Identificados

### 1. Dependências Não Utilizadas

#### Backend
- **Dependencies**: `puppeteer`, `redis`, `validator`
- **DevDependencies**: `supertest`
- **Faltando**: `form-data` (usado em import-relatorio-contatos.js)

#### Frontend
- **Dependencies**: `@dnd-kit/core`, `chart.js`, `styled-components`
- **DevDependencies**: `@types/react-dom`, `tailwindcss`
- **Faltando**: `eslint-config-react-app`, `clsx`

### 2. Arquivos Não Referenciados

#### Arquivos de Debug/Teste na Raiz
- `check-login-status.html`
- `clear-storage.html`
- `debug-frontend.html`
- `test-whatsapp.html`
- `test-auth.html`
- `test-whatsapp-init.js`
- `test-import-debug.js`

### 3. Duplicações Identificadas

#### Frontend
- `Dashboard.js` e `Dashboard.tsx` (mesmo componente em JS e TS)
- Estilos CSS duplicados em componentes individuais

#### Backend
- Rota `/api/clientes` registrada duas vezes no server.js:
  - `clienteRoutes.js` (CRUD básico)
  - `importacaoRoutes.js` (importação/sincronização)

### 4. Rotas Órfãs ou Inconsistentes

#### Rotas Backend sem Uso Frontend
- `/api/dashboard/tasks` (definida no Dashboard.tsx mas não no .js)
- Algumas rotas de admin podem estar órfãs

#### Chamadas Frontend sem Rota Backend
- Verificar se todas as chamadas axios têm rotas correspondentes

## Plano de Execução

### Fase 0 ✅ - Diagnóstico Completo
- [x] Inventário do repositório
- [x] Identificação de dependências não utilizadas
- [x] Detecção de arquivos não referenciados
- [x] Análise de duplicações e rotas órfãs
- [x] Criação deste documento

### Fase 1 - Padronização de Base (PR #1)

#### Ações Prioritárias
1. **Limpeza de Arquivos**
   - Remover arquivos de debug/teste da raiz
   - Decidir entre Dashboard.js ou Dashboard.tsx (manter TS)

2. **Configuração de Linting**
   ```bash
   # Backend
   npm install --save-dev eslint eslint-config-airbnb-base
   
   # Frontend  
   npm install --save-dev eslint eslint-config-airbnb eslint-plugin-react eslint-plugin-react-hooks
   ```

3. **Arquivos de Configuração**
   - `.editorconfig`
   - `.nvmrc` (Node 18/20)
   - `.eslintrc.js`
   - `.prettierrc`
   - `.eslintignore`
   - `.prettierignore`

4. **Centralização de Envs**
   - `backend/src/config/env.js`
   - `frontend/.env` com `REACT_APP_API_URL`

5. **README.md Atualizado**
   - Como rodar (dev/prod)
   - Variáveis de ambiente necessárias
   - Scripts disponíveis

#### Dependências a Remover
```bash
# Backend
npm uninstall puppeteer redis validator supertest
npm install form-data

# Frontend
npm uninstall @dnd-kit/core chart.js styled-components @types/react-dom tailwindcss
npm install eslint-config-react-app clsx
```

### Fase 2 - Backend Enxuto (PR #2)

#### Reestruturação de Arquitetura
```
backend/
  src/
    app.js
    server.js
    config/
      env.js
      database.js
      logger.js
    routes/
    controllers/
    services/
    repositories/
    models/
    middlewares/
    utils/
    types/
    tests/
```

#### Ações Específicas
1. **Consolidar Rotas de Clientes**
   - Mover rotas de importação para `/api/clientes/import/*`
   - Unificar em um único registro no server.js

2. **Padronização de Controllers**
   - Converter para async/await
   - Middleware de erro único
   - Validação com Zod/Joi

3. **Separação de Camadas**
   - Extrair lógica para services
   - Criar repositories para acesso ao MongoDB
   - Controllers < 100 linhas

4. **Logging**
   - Implementar Winston/Pino
   - Remover console.log

### Fase 3 - Frontend Enxuto (PR #3)

#### Reestruturação de Arquitetura
```
frontend/
  src/
    app/
    pages/
    features/
      <feature>/
        components/
        hooks/
        services/
        store/
    shared/
      components/
      ui/
      lib/
    styles/
```

#### Ações Específicas
1. **Resolver Duplicação Dashboard**
   - Manter Dashboard.tsx
   - Remover Dashboard.js
   - Garantir funcionalidade completa

2. **API Client Unificado**
   - Centralizar em `src/shared/lib/apiClient.js`
   - Interceptadores de auth
   - Base URL do env

3. **Lazy Loading**
   - Code splitting por rota
   - Componentes pesados com React.lazy

4. **Limpeza de CSS**
   - Remover estilos não utilizados
   - Consolidar variáveis CSS

### Fase 4 - Higiene e Performance (PR #4)

1. **Limpeza Final de Dependências**
   - Executar `npm prune`
   - Verificar bundle size

2. **Otimizações**
   - Compression no backend
   - Cache headers
   - Otimização de imagens

### Fase 5 - Testes e Documentação (PR #5)

1. **Testes Backend**
   - Jest + supertest
   - Rotas críticas (auth, CRUD)

2. **Testes Frontend**
   - Vitest + Testing Library
   - Componentes principais

3. **Documentação**
   - `docs/ARQUITETURA.md`
   - `docs/ROTAS.md`
   - `CONTRIBUTING.md`

## Critérios de Aceite

### Por Fase
- [ ] `npm run lint` sem erros
- [ ] `npm run build` funcionando
- [ ] Funcionalidades principais mantidas
- [ ] Bundle size reduzido
- [ ] Documentação atualizada

### Métricas de Sucesso
- **Dependências**: Redução de ~20% no package.json
- **Bundle Size**: Redução de ~15-30%
- **Arquivos**: Remoção de ~10 arquivos órfãos
- **Complexidade**: Controllers < 100 linhas
- **Cobertura**: 70%+ nas rotas críticas

## Riscos e Mitigações

### Alto Risco
- **Dashboard duplicado**: Testar ambas as versões antes de remover
- **Rotas de importação**: Verificar se todas as funcionalidades estão mapeadas

### Médio Risco
- **Dependências**: Testar build após remoção
- **Reestruturação**: Fazer em pequenos incrementos

### Baixo Risco
- **Arquivos de debug**: Podem ser removidos sem impacto
- **Linting**: Configuração incremental

## Próximos Passos

1. **Aprovação do Plano**: Review deste documento
2. **Setup do Ambiente**: Verificar Node LTS e MongoDB
3. **Início da Fase 1**: Criar branch `refactor/fase-1-base`
4. **Execução Sequencial**: Um PR por fase

---

**Última Atualização**: Janeiro 2025  
**Status**: Fase 0 Completa - Aguardando Aprovação para Fase 1