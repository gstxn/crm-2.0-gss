# Documentação da API - Sistema CRM

## Visão Geral

Esta documentação descreve todos os endpoints disponíveis na API do sistema CRM. A API utiliza autenticação JWT e segue padrões REST.

**Base URL:** `http://localhost:3001/api`

## Autenticação

A maioria dos endpoints requer autenticação via JWT token no header:
```
Authorization: Bearer <token>
```

## Códigos de Status HTTP

- `200` - Sucesso
- `201` - Criado com sucesso
- `400` - Erro de validação
- `401` - Não autorizado
- `403` - Acesso negado
- `404` - Não encontrado
- `500` - Erro interno do servidor

---

## 1. Autenticação de Usuários

### POST /api/users/register
**Descrição:** Registrar novo usuário
**Autenticação:** Não requerida

**Body:**
```json
{
  "nome": "string",
  "email": "string",
  "senha": "string",
  "cpf": "string"
}
```

**Resposta:**
```json
{
  "_id": "string",
  "nome": "string",
  "email": "string",
  "token": "string"
}
```

### POST /api/users/login
**Descrição:** Fazer login
**Autenticação:** Não requerida

**Body:**
```json
{
  "email": "string",
  "senha": "string"
}
```

**Resposta:**
```json
{
  "_id": "string",
  "nome": "string",
  "email": "string",
  "token": "string"
}
```

### POST /api/users/forgotpassword
**Descrição:** Solicitar reset de senha
**Autenticação:** Não requerida

**Body:**
```json
{
  "email": "string"
}
```

### PUT /api/users/resetpassword/:resetToken
**Descrição:** Resetar senha com token
**Autenticação:** Não requerida

**Body:**
```json
{
  "senha": "string"
}
```

### GET /api/users/profile
**Descrição:** Obter perfil do usuário logado
**Autenticação:** Requerida

**Resposta:**
```json
{
  "_id": "string",
  "nome": "string",
  "email": "string"
}
```

### PUT /api/users/profile
**Descrição:** Atualizar perfil do usuário
**Autenticação:** Requerida

**Body:**
```json
{
  "nome": "string",
  "email": "string"
}
```

---

## 2. Clientes

### GET /api/clientes
**Descrição:** Listar clientes
**Autenticação:** Requerida

**Query Parameters:**
- `page` (opcional): Número da página
- `limit` (opcional): Itens por página
- `search` (opcional): Termo de busca

### POST /api/clientes
**Descrição:** Criar novo cliente
**Autenticação:** Requerida

**Body:**
```json
{
  "nome": "string",
  "email": "string",
  "telefone": "string",
  "empresa": "string"
}
```

### GET /api/clientes/:id
**Descrição:** Obter cliente por ID
**Autenticação:** Requerida

### PUT /api/clientes/:id
**Descrição:** Atualizar cliente
**Autenticação:** Requerida

### DELETE /api/clientes/:id
**Descrição:** Deletar cliente
**Autenticação:** Requerida

### POST /api/clientes/:id/historico
**Descrição:** Adicionar histórico ao cliente
**Autenticação:** Requerida

### POST /api/clientes/import
**Descrição:** Importar clientes via planilha
**Autenticação:** Requerida
**Content-Type:** multipart/form-data

### POST /api/clientes/sync-sheets
**Descrição:** Sincronizar com Google Sheets
**Autenticação:** Requerida

### GET /api/clientes/import/status/:jobId
**Descrição:** Verificar status da importação
**Autenticação:** Requerida

### GET /api/clientes/export
**Descrição:** Exportar clientes
**Autenticação:** Requerida

---

## 3. Médicos

### GET /api/medicos
**Descrição:** Listar médicos
**Autenticação:** Requerida

### POST /api/medicos
**Descrição:** Criar novo médico
**Autenticação:** Requerida

### GET /api/medicos/:id
**Descrição:** Obter médico por ID
**Autenticação:** Requerida

### PUT /api/medicos/:id
**Descrição:** Atualizar médico
**Autenticação:** Requerida

### DELETE /api/medicos/:id
**Descrição:** Deletar médico
**Autenticação:** Requerida

### POST /api/medicos/:id/documentos
**Descrição:** Upload de documentos do médico
**Autenticação:** Requerida

### POST /api/medicos/:id/historico
**Descrição:** Adicionar histórico ao médico
**Autenticação:** Requerida

---

## 4. Oportunidades

### GET /api/oportunidades
**Descrição:** Listar oportunidades
**Autenticação:** Requerida

### POST /api/oportunidades
**Descrição:** Criar nova oportunidade
**Autenticação:** Requerida

### GET /api/oportunidades/:id
**Descrição:** Obter oportunidade por ID
**Autenticação:** Requerida

### PUT /api/oportunidades/:id
**Descrição:** Atualizar oportunidade
**Autenticação:** Requerida

### DELETE /api/oportunidades/:id
**Descrição:** Deletar oportunidade
**Autenticação:** Requerida

### POST /api/oportunidades/:id/medicos
**Descrição:** Adicionar médico à oportunidade
**Autenticação:** Requerida

### PUT /api/oportunidades/:id/medicos/:medicoId
**Descrição:** Atualizar status do médico na oportunidade
**Autenticação:** Requerida

### POST /api/oportunidades/:id/comentarios
**Descrição:** Adicionar comentário à oportunidade
**Autenticação:** Requerida

### POST /api/oportunidades/:id/historico
**Descrição:** Adicionar histórico à oportunidade
**Autenticação:** Requerida

---

## 5. Dashboard

### GET /api/dashboard/stats
**Descrição:** Obter estatísticas do dashboard
**Autenticação:** Requerida

**Resposta:**
```json
{
  "totalClientes": "number",
  "totalMedicos": "number",
  "totalOportunidades": "number",
  "faturamentoMes": "number"
}
```

### GET /api/dashboard/activities
**Descrição:** Obter atividades recentes
**Autenticação:** Requerida

### GET /api/dashboard/tasks
**Descrição:** Obter tarefas pendentes
**Autenticação:** Requerida

---

## 6. WhatsApp

### GET /api/whatsapp/status
**Descrição:** Obter status da conexão WhatsApp
**Autenticação:** Não requerida

**Resposta:**
```json
{
  "success": true,
  "isReady": "boolean",
  "qrCode": "string",
  "status": "string"
}
```

### POST /api/whatsapp/reset-qr
**Descrição:** Forçar regeneração do QR code
**Autenticação:** Não requerida

### POST /api/whatsapp/initialize
**Descrição:** Inicializar conexão WhatsApp
**Autenticação:** Não requerida

### POST /api/whatsapp/disconnect
**Descrição:** Desconectar WhatsApp
**Autenticação:** Não requerida

### POST /api/whatsapp/send-message
**Descrição:** Enviar mensagem via WhatsApp
**Autenticação:** Requerida

**Body:**
```json
{
  "to": "string",
  "message": "string",
  "mediaPath": "string (opcional)"
}
```

### POST /api/whatsapp/bulk-dispatch
**Descrição:** Envio em massa via WhatsApp
**Autenticação:** Requerida

### GET /api/whatsapp/queue-stats
**Descrição:** Estatísticas da fila de envio
**Autenticação:** Requerida

### GET /api/whatsapp/chats
**Descrição:** Listar conversas do WhatsApp
**Autenticação:** Requerida

---

## 7. Mensagens

### GET /api/mensagens/nao-lidas
**Descrição:** Obter mensagens não lidas
**Autenticação:** Requerida

**Resposta:**
```json
{
  "success": true,
  "mensagens": [
    {
      "_id": "string",
      "remetente": {
        "nome": "string",
        "telefone": "string"
      },
      "assunto": "string",
      "criadoEm": "date",
      "chatId": "string"
    }
  ],
  "total": "number"
}
```

### PUT /api/mensagens/:id/marcar-lida
**Descrição:** Marcar mensagem como lida
**Autenticação:** Requerida

### GET /api/mensagens
**Descrição:** Listar todas as mensagens com paginação
**Autenticação:** Requerida

**Query Parameters:**
- `page`: Número da página (padrão: 1)
- `limit`: Itens por página (padrão: 20)
- `chatId`: Filtrar por chat específico

---

## 8. Disparo de Mensagens

### GET /api/disparo/contatos
**Descrição:** Obter contatos para disparo
**Autenticação:** Não requerida

**Query Parameters:**
- `especialidade`: Filtrar por especialidade
- `status`: Status dos contatos (padrão: "novo,fila")
- `page`: Página (padrão: 1)
- `limit`: Limite por página (máximo: 500)
- `formato`: Formato da resposta (json/csv)

### GET /api/disparo/especialidades
**Descrição:** Listar especialidades disponíveis
**Autenticação:** Não requerida

### GET /api/disparo/stats
**Descrição:** Estatísticas de disparo
**Autenticação:** Não requerida

### POST /api/disparo/marcar-enviado
**Descrição:** Marcar contatos como enviados
**Autenticação:** Requerida

**Body:**
```json
{
  "contatos": ["id1", "id2"],
  "disparoId": "string"
}
```

### POST /api/disparo/enviar
**Descrição:** Enviar mensagens para contatos
**Autenticação:** Requerida

### POST /api/disparo/marcar-falha
**Descrição:** Marcar envios como falha
**Autenticação:** Requerida

---

## 9. Templates

### GET /api/templates/disparo
**Descrição:** Listar templates de disparo
**Autenticação:** Requerida

**Resposta:**
```json
[
  {
    "id": "string",
    "nome": "string",
    "tipo": "string",
    "assunto": "string",
    "conteudo": "string",
    "variaveis": ["string"],
    "ativo": "boolean"
  }
]
```

### GET /api/templates/disparo/:id
**Descrição:** Obter template específico
**Autenticação:** Requerida

---

## 10. Utilitários

### GET /api/especialidades
**Descrição:** Listar especialidades médicas
**Autenticação:** Não requerida

### GET /api/estados
**Descrição:** Listar estados do Brasil
**Autenticação:** Não requerida

### GET /api/cidades/:estado
**Descrição:** Listar cidades por estado
**Autenticação:** Não requerida

---

## 11. WebSocket (Tempo Real)

### GET /api/whatsapp-socket/socket/stats
**Descrição:** Estatísticas das conexões WebSocket
**Autenticação:** Requerida

### GET /api/whatsapp-socket/conversations
**Descrição:** Obter conversas via HTTP (fallback)
**Autenticação:** Requerida

### GET /api/whatsapp-socket/conversations/:chatId/messages
**Descrição:** Obter mensagens de uma conversa específica
**Autenticação:** Requerida

**Query Parameters:**
- `page`: Página (padrão: 1)
- `limit`: Limite (padrão: 50)

### POST /api/whatsapp-socket/send-message
**Descrição:** Enviar mensagem via HTTP (fallback)
**Autenticação:** Requerida

---

## 12. Relatórios WhatsApp

### GET /api/whatsapp-reports/dashboard
**Descrição:** Dashboard de estatísticas do WhatsApp
**Autenticação:** Requerida

### GET /api/whatsapp-reports/logs
**Descrição:** Listar logs com filtros e paginação
**Autenticação:** Requerida

**Query Parameters:**
- `page`, `limit`: Paginação
- `status`: Filtrar por status
- `disparoId`: Filtrar por ID do disparo
- `telefone`: Filtrar por telefone
- `dataInicio`, `dataFim`: Filtrar por período
- `temResposta`: Filtrar por mensagens com resposta
- `origem`: Filtrar por origem
- `sortBy`, `sortOrder`: Ordenação

---

## Área Administrativa

Todos os endpoints administrativos estão sob `/api/admin/` e requerem permissões especiais.

### Autenticação Admin
- `POST /api/admin/auth/login` - Login administrativo
- `GET /api/admin/auth/me` - Perfil do admin
- `POST /api/admin/auth/logout` - Logout

### Gestão de Usuários Admin
- `GET /api/admin/users` - Listar usuários
- `POST /api/admin/users` - Criar usuário
- `GET /api/admin/users/:id` - Obter usuário
- `PUT /api/admin/users/:id` - Atualizar usuário
- `DELETE /api/admin/users/:id` - Deletar usuário

### Logs de Auditoria
- `GET /api/admin/logs` - Listar logs
- `GET /api/admin/logs/:id` - Obter log específico
- `GET /api/admin/logs/user/:userId` - Logs por usuário
- `GET /api/admin/logs/entity/:entity/:entityId?` - Logs por entidade
- `GET /api/admin/logs/stats` - Estatísticas dos logs

### Taxonomias
- `GET /api/admin/taxonomias` - Listar taxonomias
- `POST /api/admin/taxonomias` - Criar taxonomia
- `GET /api/admin/taxonomias/:id` - Obter taxonomia
- `PUT /api/admin/taxonomias/:id` - Atualizar taxonomia
- `DELETE /api/admin/taxonomias/:id` - Deletar taxonomia
- `GET /api/admin/taxonomias/tipo/:tipo` - Taxonomias por tipo

---

## Rate Limiting

- **WhatsApp endpoints:** 100 requests por 15 minutos
- **Disparo endpoints:** 100 requests por 15 minutos
- **Outros endpoints:** Sem limite específico

## Tratamento de Erros

Todos os erros seguem o formato:
```json
{
  "success": false,
  "message": "Descrição do erro",
  "error": "Detalhes técnicos (opcional)",
  "code": "CODIGO_ERRO (opcional)"
}
```

## Códigos de Erro Comuns

- `UNAUTHORIZED` - Token não fornecido ou inválido
- `FORBIDDEN` - Acesso negado
- `VALIDATION_ERROR` - Erro de validação dos dados
- `NOT_FOUND` - Recurso não encontrado
- `RATE_LIMIT_EXCEEDED` - Limite de requisições excedido

---

**Última atualização:** Janeiro 2025
**Versão da API:** 1.0.0