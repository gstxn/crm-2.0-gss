# CRM WhatsApp System - Sistema Completo de Gestão

## 📋 Descrição

Sistema completo de CRM com integração WhatsApp, Kanban e gestão de clientes e médicos. Desenvolvido com Node.js, React e MongoDB.

## 🚀 Funcionalidades

### 📊 Dashboard
- Visão geral de métricas
- Gráficos e relatórios
- Estatísticas em tempo real

### 👥 Gestão de Clientes
- Cadastro e edição de clientes
- Importação via planilhas
- Histórico de interações

### 👨‍⚕️ Gestão de Médicos
- Cadastro de médicos
- Sistema de disparo de mensagens
- Controle de campanhas

### 📱 WhatsApp Integration
- Envio de mensagens automatizadas
- Gestão de filas de mensagens
- Logs de disparos
- Dashboard de WhatsApp

### 📋 Sistema Kanban
- Gestão de tarefas
- Drag & drop
- Comentários e anexos
- Boards personalizáveis

### 📈 Relatórios
- Relatórios de clientes
- Estatísticas de campanhas
- Exportação de dados

## 🛠️ Tecnologias

### Backend
- Node.js
- Express.js
- MongoDB
- Redis
- JWT Authentication
- WhatsApp Web.js
- Multer (upload de arquivos)

### Frontend
- React 18
- React Router DOM
- Axios
- Chart.js
- Material-UI
- Tailwind CSS
- Framer Motion

## 📦 Instalação

### Pré-requisitos
- Node.js (v16 ou superior)
- MongoDB
- Redis
- Git

### Backend
```bash
cd backend
npm install
cp .env.example .env
# Configure as variáveis no arquivo .env
npm start
```

### Frontend
```bash
cd frontend
npm install
npm start
```

## ⚙️ Configuração

### Variáveis de Ambiente (Backend)
```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb://localhost:27017/crm
JWT_SECRET=seu_jwt_secret_aqui
JWT_EXPIRE=30d
FRONTEND_URL=http://localhost:3000
FEATURE_CLIENTES_IMPORT_SYNC=true
ADMIN_ENABLED=true
KANBAN_ENABLED=true
```

## 🚀 Deploy

### Vercel (Frontend)
```bash
npm run vercel-build
```

### Backend (Node.js)
```bash
npm run build
npm start
```

## 📁 Estrutura do Projeto

```
├── backend/
│   ├── controllers/     # Controladores da API
│   ├── models/         # Modelos do MongoDB
│   ├── routes/         # Rotas da API
│   ├── services/       # Serviços e lógica de negócio
│   ├── middleware/     # Middlewares
│   ├── config/         # Configurações
│   └── server.js       # Servidor principal
├── frontend/
│   ├── src/
│   │   ├── components/ # Componentes React
│   │   ├── pages/      # Páginas da aplicação
│   │   ├── services/   # Serviços de API
│   │   └── styles/     # Estilos CSS
│   └── public/         # Arquivos públicos
└── docs/              # Documentação
```

## 🔐 Autenticação

O sistema utiliza JWT para autenticação. Para acessar as rotas protegidas, inclua o token no header:

```
Authorization: Bearer <seu_token>
```

## 📱 WhatsApp

Para usar a integração WhatsApp:
1. Execute o backend
2. Acesse o dashboard WhatsApp
3. Escaneie o QR Code
4. Configure as mensagens e campanhas

## 🤝 Contribuição

1. Fork o projeto
2. Crie uma branch para sua feature
3. Commit suas mudanças
4. Push para a branch
5. Abra um Pull Request

## 📄 Licença

Este projeto está sob a licença MIT.

## 📞 Suporte

Para suporte, entre em contato através do email ou abra uma issue no GitHub.

---

**Desenvolvido com ❤️ para gestão eficiente de relacionamento com clientes**