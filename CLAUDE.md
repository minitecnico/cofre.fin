# Cofre — Painel financeiro pessoal

App de controle financeiro pessoal. **Frontend React puro conversando direto com Supabase** (sem servidor Node intermediário). Auth, RLS, lógica de negócio em RPCs PL/pgSQL. PWA instalável.

Única exceção ao "sem backend": a função serverless `frontend/api/push-notify.js` (Vercel), que envia o Web Push do aviso de pagamento.

A segurança vem das **policies de Row Level Security** do Postgres — nunca de esconder dados. A `anon key` do Supabase é pública por design.

---

## Como trabalhar neste repo

Estas quatro regras valem para qualquer alteração de código. Versão completa em `.claude/skills/karpathy-guidelines/SKILL.md` (invocável via `/karpathy-guidelines`).

1. **Pense antes de codar.** Declare premissas. Se há mais de uma interpretação, apresente-as em vez de escolher em silêncio. Se algo está obscuro, pergunte antes de implementar.
2. **Simplicidade primeiro.** O mínimo de código que resolve o problema. Nada de abstração para uso único, "flexibilidade" não pedida ou tratamento de erro para cenário impossível.
3. **Mudanças cirúrgicas.** Toda linha alterada deve rastrear até o pedido. Não refatore o que não está quebrado; código morto não relacionado se menciona, não se apaga. Remova só os órfãos que a sua própria mudança criou.
4. **Execução guiada por objetivo.** Antes de começar, defina como saberá que funcionou. Sem testes automatizados aqui, o critério é concreto e observável: `npm run build` limpo, passo reproduzível na UI, ou query SQL que comprove o resultado.

---

## Stack real (verificada)

| Camada | Tecnologia | Versão |
|---|---|---|
| Build | Vite | ^5.2 |
| UI | React | ^18.3 |
| Roteamento | react-router-dom | ^6.23 |
| Estilo | Tailwind CSS | ^3.4 |
| Ícones | lucide-react (ação) + Fluent Emoji Flat via `AppIcon` (tema) | ^0.383 |
| Gráficos | Recharts | ^2.12 |
| Planilhas | xlsx (SheetJS) | ^0.18 |
| Backend | @supabase/supabase-js | ^2.45 |
| Deploy | Vercel | — |
| Banco | Postgres (Supabase) | — |

**Não há TypeScript.** Tudo `.jsx` / `.js`. Não introduzir TS sem que seja pedido.

**Não há testes automatizados** (sem Jest/Vitest/Playwright). Não inventar testes a menos que seja pedido explicitamente.

**Não há gerenciador de estado externo** (sem Redux, Zustand, React Query). Só hooks + Context API.

---

## Estrutura real do projeto

```
frontend/
├── index.html              # HTML root, configura PWA (manifest, icons, fonts)
├── vite.config.js          # config mínima (porta 5173)
├── vercel.json             # SPA rewrite — /* → index.html
├── tailwind.config.js      # paleta accent/ink, sombras soft, gradientes
├── postcss.config.js
├── public/
│   ├── manifest.json       # PWA manifest
│   ├── favicon.ico
│   └── icons/              # ícones PWA (72/96/128/144/152/180/192/384/512)
└── src/
    ├── main.jsx            # ReactDOM.createRoot
    ├── App.jsx             # rotas + Providers (Auth, Month, BrowserRouter)
    ├── context/
    │   ├── AuthContext.jsx     # user, login, register, logout
    │   └── MonthContext.jsx    # mês selecionado (YYYY-MM) + helpers
    ├── hooks/
    │   ├── useDashboard.js     # dados do dashboard p/ mês atual
    │   ├── useTransactions.js  # CRUD + togglePaid (otimista)
    │   ├── useDisclosure.js    # open/close/toggle p/ modais
    │   ├── useAlerts.js        # alertas computados de transações/cartões
    │   ├── useAutoRecurring.js # gera recorrências do mês ao mudar de mês
    │   ├── useTravel.js        # useTrips / useTrip (cache offline + fila de envio)
    │   └── useInstallPrompt.js # PWA install prompt
    ├── services/
    │   ├── supabase.js         # singleton do cliente Supabase
    │   ├── index.js            # transactionService, categoryService, cardService,
    │   │                       # recurringService, dashboardService
    │   ├── goals.js            # weeklyChallengeService, goalService, noteService
    │   ├── alerts.js           # service puro: gera lista de alertas
    │   ├── importExport.js     # CSV/XLSX
    │   ├── fipe.js             # fipeService (fetch direto, domínio liberado na CSP do vercel.json)
    │   ├── vehicles.js         # vehicleService (ficha do veículo, vínculo com empréstimo)
    │   ├── travel.js           # tripService (gastos, viajantes, link) + travelOutbox + travelCache
    │   ├── admin.js            # adminService (central do admin) + trackEvent
    │   └── feedback.js         # feedbackService (problemas/sugestões enviados em Ajustes)
    ├── components/
    │   ├── Layout.jsx              # TopNav + Header + Outlet + BottomNav + FAB
    │   ├── TopNav.jsx              # navegação no topo, desktop md+ (grupos com menu)
    │   ├── MobileHeader.jsx        # mobile only
    │   ├── BottomNav.jsx           # mobile only
    │   ├── FloatingAddButton.jsx   # FAB de adicionar
    │   ├── ProtectedRoute.jsx      # redireciona /login se !user
    │   ├── Modal.jsx               # modal base (bottom-sheet no mobile, centered no desktop)
    │   ├── MonthSelector.jsx       # navegação ◀ mês ▶
    │   ├── Charts.jsx              # MonthlyChart (mês a mês) + CategoryChart (Recharts)
    │   ├── MonthSummary.jsx        # resumo do mês pra enviar (WhatsApp/copiar)
    │   ├── TransactionForm.jsx     # form principal (suporta parcelamento e recorrência)
    │   ├── TransactionList.jsx     # lista com togglePaid e ações
    │   ├── BatchTransactionForm.jsx # lançamento em massa
    │   ├── AlertCenter.jsx         # sino de alertas
    │   ├── AppIcon.jsx             # ícone ilustrado de tema (docs/estilo-icones-ideias.md)
    │   ├── Avatar.jsx              # avatar da pessoa (DiceBear Personas, gerado offline pela semente)
    │   ├── appIconArt.js           # GERADO por scripts/build-app-icons.mjs (npm run icons)
    │   ├── ChangePasswordModal.jsx
    │   ├── GoalsList.jsx
    │   ├── WeeklyChallenge.jsx     # desafio 52 semanas
    │   ├── NotesEditor.jsx
    │   ├── InstallBanner.jsx       # banner "instalar app" PWA
    │   ├── TripExpenses.jsx        # caderno de gastos da viagem
    │   ├── TripTravelers.jsx       # viajantes (convite pelo @nick)
    │   ├── TripShareModal.jsx      # link público dos gastos
    │   ├── TripForm.jsx / TripBudgetBar.jsx
    │   ├── FeedbackModal.jsx       # "Relatar problema ou sugerir" (Ajustes)
    │   ├── LoanStatement.jsx       # extrato do empréstimo (app e link público)
    │   ├── LoanDetail.jsx          # detalhe do empréstimo: taxa, observações, convite @nick, link
    │   ├── LoansSharedWithMe.jsx   # convites recebidos + empréstimos que acompanho
    │   └── Toast.jsx               # toast top-right (desktop) / top (mobile)
    ├── pages/
    │   ├── Login.jsx
    │   ├── Dashboard.jsx           # rota / — "Início": acesso rápido, atenção, gráficos
    │   ├── TransactionListPage.jsx # /incomes e /expenses (mesma page, prop type)
    │   ├── Cards.jsx               # cartões + faturas + ciclos
    │   ├── Categories.jsx
    │   ├── Recurring.jsx           # modelos de transações recorrentes
    │   ├── Goals.jsx               # desafio 52 semanas + metas + notas
    │   ├── ImportExport.jsx
    │   ├── Admin.jsx               # /admin — central do administrador (só app_admins): uso, usuários,
    │   │                           # logs e mensagens recebidas
    │   ├── Vehicles.jsx            # /veiculos — Meus veículos (ficha, FIPE, IPVA) + aba Tabela FIPE
    │   │                           # (FipeLookup.jsx; /fipe redireciona pra ?aba=fipe)
    │   ├── Trips.jsx               # /viagens — lista de viagens (centro de custos)
    │   ├── TripDetail.jsx          # /viagens/:id — custo, gastos, viajantes, observações
    │   ├── TripPublic.jsx          # /viagem/:code — gastos da viagem por link (sem login)
    │   ├── LoanPublic.jsx          # /emprestimo/:code — extrato do empréstimo por link (sem login)
    │   └── Settings.jsx
    ├── constants/
    │   ├── index.js                # constantes do app (prazos, PIX, cartões, PUBLIC_APP_URL)
    │   └── banks.js                # catálogo de bancos BR + findBank() (logos)
    ├── utils/
    │   ├── format.js               # formatCurrency, formatDate, parseAmount, todayISO,
    │   │                           # generateInstallmentDates, splitInstallmentAmount
    │   └── charges.js              # carteira de cobranças (credor e extrato público)
    └── styles/
        └── index.css               # @tailwind + @layer components (card-flat, btn-*, etc)

supabase/
├── schema.sql                              # base: tabelas, RLS, trigger, RPCs
└── migration_*.sql                         # rodadas em ordem cronológica:
    ├── migration_paid.sql                  # status pago/pendente em despesas
    ├── migration_monthly.sql               # filtros por mês nas RPCs
    ├── migration_installments.sql          # parcelamento (installment_group_id)
    ├── migration_recurring.sql             # tabela recurring_transactions + lazy gen
    ├── migration_recurring_kind.sql        # kind: 'recurring' | 'subscription'
    ├── migration_card_smart_limit.sql      # limite do cartão considera só não-pagas
    └── migration_card_bill_by_month.sql    # fatura = lançamentos do mês (versiona as RPCs de cartão)
```

---

## Domínio: como o app pensa em dinheiro

### Regra mestra do saldo (LEIA ANTES DE MEXER NESSA LÓGICA)

```
saldo = Σ receitas − Σ despesas
```

**Toda despesa diminui o saldo no momento do cadastro**, independente da forma de pagamento (conta, débito, dinheiro **ou cartão de crédito**).

O cartão é uma "etiqueta organizacional" — permite ver fatura, limite e ciclo separadamente, mas **não muda o cálculo do saldo**. A motivação: evitar "falsa sensação de riqueza" quando o usuário gasta no cartão e o saldo continua alto.

Se algum código futuro contradisser isso ("subtrair só ao pagar a fatura"), o código está errado, não a regra.

### Mês como ciclo fechado

Toda a UI gira em torno do **mês selecionado** (`MonthContext`). Filtros, dashboards e listas respeitam esse mês. RPCs recebem `p_month` no formato `'YYYY-MM'`.

A pessoa pode navegar entre meses sem perder contexto — recorrências são geradas sob demanda quando ela abre um mês novo.

### Cartão: ciclo e limite

- `closing_day`: dia do mês em que a fatura fecha.
- `due_day`: dia em que vence.
- **Fatura do mês M = despesas do cartão datadas em M** (vence em M no `due_day`). O usuário lança o total da fatura como uma despesa por cartão por mês, perto do vencimento — a data NÃO é tratada como dia da compra (não empurra pra fatura seguinte depois do fechamento).
- **Fatura atual** = a primeira que ainda não venceu.
- **Limite ocupado** = o que falta pagar da fatura atual.
- Ao marcar uma despesa do cartão como paga, ela deixa de ocupar limite.

A lógica vive em `card_bill_dates()`, `get_card_summary()`, `get_card_bills()`, `get_card_bill_transactions()`, `pay_card_bill()` no SQL (`migration_card_bill_by_month.sql`). O sino (`alerts.js`) avisa despesa de cartão pelo vencimento da fatura, não pela data do lançamento.

### Parcelamento

Cada parcela é uma **transação independente** em `transactions`, datada no mês correto. Todas compartilham `installment_group_id` (UUID). O `transactionService.createInstallments()` faz a divisão (com ajuste de centavos na primeira parcela) e a geração de datas (mantendo o dia, com fallback para último dia do mês).

### Recorrências (lazy generation)

`recurring_transactions` guarda **modelos** (templates). Quando o usuário abre um mês, o hook `useAutoRecurring` chama `recurringService.generateForMonth(month)` que cria as transações faltantes daquele mês — idempotente. Editar o modelo NÃO altera meses já gerados.

`kind` distingue `'recurring'` (aluguel, conta de luz, salário) de `'subscription'` (Netflix, Spotify). Empréstimos NÃO entram aqui — vão por parcelamento.

### Empréstimos (aba em Recorrências)

**Exceção deliberada à regra do saldo** (decisão do usuário, 2026-11-26): empréstimo criado pelo LoanForm nasce com as parcelas em `loan_parcels`, **fora** de `transactions` — não entram nas despesas, no saldo, nos gráficos nem na fatura. Em Despesas, o quadro `LoanParcelsMonth` inclui a parcela do mês (`loan_parcels_include` move a linha pra `transactions`, mesmo id) ou tira (`loan_parcels_exclude`); no detalhe do empréstimo, o switch "Lançar parcelas nas despesas" move todas (`loan_set_in_budget`). Por isso nenhuma RPC de saldo/fatura filtra nada: o que está em `transactions` conta, o que está em `loan_parcels` não. Empréstimos anteriores à mudança continuam com as parcelas em `transactions`.

Empréstimo = parcelamento com `installment_total >= 36` (`loanService`). `loan_meta` (`migration_loans_share.sql`, chave `installment_group_id`) guarda observações, taxa informada à mão (% a.m.; senão vale a gravada pelo LoanForm em `[Financiamento]` na 1ª parcela) e `share_code` → `/emprestimo/:code` → `resolve_loan_share` (anon; parcelas, taxa, resumo do financiamento e observações — sem categoria, cartão nem ids). Convite pelo @nick como nas Viagens (`invite_to_loan`, `respond_loan_invite`, `loan_members`/`loan_invites`): quem aceita acompanha só leitura em Empréstimos via `list_loans_shared_with_me` — o extrato sai de `loan_statement()` (interna), nunca de select em `transactions` do dono.

Comprovantes do empréstimo (`migration_loan_receipts.sql`, `LoanReceipts.jsx`, métodos `*Receipt*` do `loanService`): tabela `loan_receipts` (chave `installment_group_id`) + bucket privado `loan-receipts` (`{user_id}/{group_id}/{uuid}.{ext}`). Só o dono vê, sem link público nem acompanhantes. Excluir o empréstimo apaga os comprovantes.

Despesas adicionais do bem financiado (`migration_loan_expenses.sql`, `LoanExpenses.jsx`, `LOAN_EXPENSE_CATEGORIES`): tabela `loan_expenses` (manutenção, impostos, seguro, combustível, outros; anexo opcional no mesmo bucket `loan-receipts`). **Caderno à parte, como as viagens** — não entra em `transactions` nem no saldo; serve pra ver o custo real do bem ("parcelas pagas + despesas"). O detalhe do empréstimo tem 4 abas: Parcelas, Veículo, Despesas, Documentos. Excluir o empréstimo apaga as despesas e os anexos.

Veículos (`migration_vehicles.sql`, `pages/Vehicles.jsx`, `VehicleCard`/`VehicleForm`/`LoanVehicle`): tabela `vehicles` (placa, UF, marca/modelo/ano, RENAVAM, códigos e último preço FIPE, `ipva_due` manual, `installment_group_id` opcional — 1 veículo por empréstimo). Excluir o empréstimo só desfaz o vínculo. IPVA: **não há API** — `constants/ipva.js` guarda o calendário por final de placa só das UFs conferidas na fonte oficial (hoje SP e PR 2027); sem calendário, a tela linka a busca na Sefaz e usa `ipva_due`. Atualizar o arquivo a cada ano. Consulta de modelo pela placa exige API paga — não implementada.

Gestão do veículo (`/veiculos/:id`, `pages/VehicleDetail.jsx`, `migration_vehicle_management.sql`): abas Resumo (indicadores + gráficos mês a mês e por categoria, cálculos em `vehicleStats()` de `utils/vehicle.js`), Despesas, Documentos, Dados. Despesas (`loan_expenses`) e documentos (`loan_receipts`) pertencem ao veículo (`vehicle_id`), ao empréstimo (`installment_group_id`) ou aos dois — a tela mostra a união (`scope` nos métodos do `loanService`); excluir um apaga só o que é exclusivo dele (`detachOrDelete`). Despesa tem `odometer` e `liters` → custo por km e consumo (km/l). Cores das categorias = paleta categórica validada (skill dataviz). Documentos compartilhados (`migration_loan_shared_docs.sql`, `SharedLoanDocs.jsx`): com `loan_meta.share_docs` ligado (aba Documentos do empréstimo), quem tem o link e quem acompanha pelo @nick veem os documentos (vêm em `loan_statement().documents`) e enviam novos — arquivo em `link/{code}/…` ou `member/{group}/…` no bucket, linha criada pela RPC `loan_doc_add` no nome do dono (`sender_name`, `via`), limite de 50. Desligado por padrão. O botão + (FAB) tem a aba Veículo (`VehicleQuickExpense`): lança gasto direto na gestão do veículo — nunca em `transactions`, cartões ou saldo (decisão do usuário, 2026-12-10: gestão do veículo separada).

### Viagens (caderno de gastos à parte)

`migration_trips.sql` + `migration_trips_shared.sql`. **Exceção deliberada à regra do saldo** (decisão do usuário, 2026-11-05): gastos de viagem ficam em `trip_expenses`, **não** em `transactions` — não entram nas despesas do mês nem no saldo; o propósito é saber quanto a viagem custou. Categorias fixas (`TRIP_CATEGORIES`, check no banco) porque cada viajante tem as próprias categorias. `card_label` é só a anotação do cartão usado.

Viajantes como nas metas coletivas: `trip_members` (dono entra por trigger) + `trip_invites`; convite pelo @nick (`invite_to_trip`), aceite em Viagens (`respond_trip_invite`, `list_my_trip_invites`). Viajantes leem a viagem (`is_trip_member()`) e anotam gastos; cada um edita/exclui os próprios, o dono todos. Link público só leitura: `trips.share_code` (CSPRNG, null = desligado) → `/viagem/:code` → `resolve_trip_share` (anon; sem observações, orçamento, cartão nem ids). Excluir a viagem apaga os gastos dela. Na UI de Viagens não há botão de excluir exposto: excluir fica dentro do Editar (viajante/convite: modo "Gerenciar"), sempre com confirmação.

Feito pra lugar sem sinal: `travelCache` guarda no localStorage a última versão de cada viagem; gasto anotado offline entra no `travelOutbox` e sobe quando a rede volta (UUID gerado no cliente + upsert ignorando duplicado = reenvio não duplica). As páginas de Viagens (menos a pública) ficam fora do lazy de propósito (precisam abrir offline). O `AuthContext` usa o último usuário salvo quando o token venceu e não há rede para renovar.

O mapa (lugares marcados pelo GPS, mapa offline) saiu da UI em 2026-11-05 pra focar nos gastos — o código está no histórico (commits `dfbca69`, `a9348c3`) e a tabela `trip_places` continua no banco.

---

## Schema do Postgres (resumo)

### Tabelas

- **`categories`** — `user_id`, `name`, `type` ('income'|'expense'), `color`, `icon`. Unique em `(user_id, name, type)`. **Trigger** `create_default_categories()` cria 10 categorias ao fazer signup.
- **`credit_cards`** — `user_id`, `name`, `brand`, `last_digits`, `card_limit`, `closing_day`, `due_day`, `color`, `active`. Soft delete via `active = false`.
- **`transactions`** — `user_id`, `type`, `amount`, `description`, `date`, `category_id`, `credit_card_id?`, `paid`, `installment_total?`, `installment_number?`, `installment_group_id?`, `recurring_id?`.
- **`recurring_transactions`** — modelos: `day_of_month`, `start_month`, `kind`, `active`.
- Tabelas de Goals: `weekly_challenges`, `goals`, `notes` (ver `services/goals.js`).
- **Metas coletivas** (`migration_goals_shared.sql`): `goals.is_shared` + `pix_*` (conta onde todos depositam), `profiles` (@nick único por usuário, `profileService`), `goal_members`, `goal_invites` (convite pelo @nick dentro do app, aceito pelo convidado), `goal_contributions`. Exceção à policy única: participantes **leem** a meta via `is_goal_member()`; convidar/aceitar/depositar só por RPC (`invite_to_goal`, `respond_goal_invite`, `goal_contribute`; editar/excluir o próprio depósito: `goal_contribution_update`/`_delete` em `migration_goals_contrib_edit.sql`; desde `migration_goals_contrib_personal.sql` metas individuais também gravam depósitos em `goal_contributions`). Realtime ligado nas 4 tabelas.
- **Comprovantes de PIX das metas** (`migration_goal_receipts.sql`, `goalReceiptService`): tabela `goal_receipts` + bucket privado `goal-receipts` (`{quem enviou}/{goal_id}/{uuid}.{ext}`). Dono e participantes enviam e veem; só o dono da meta exclui (RLS da tabela e do Storage). Excluir: arquivo antes da linha — a policy do Storage libera o dono pela linha.
- **Central do administrador** (`migration_admin.sql` + `migration_admin_comms.sql`): tudo por RPC `admin_*` que confere `is_admin()`; só contagens e datas, nunca valores. `app_feedback` (problema/sugestão enviado em Ajustes; a pessoa só insere, o admin lê e marca aberta/resolvida; resposta por e-mail). Avisos do admin pros usuários (faixa + push) existiram e saíram em 2026-11-05 a pedido do usuário — não recriar sem pedido.

### RLS

Todas as tabelas têm uma única policy `for all using (auth.uid() = user_id) with check (auth.uid() = user_id)`. Nunca passe `user_id` nos selects — o RLS filtra. Nos inserts, **é obrigatório** passar `user_id` (a `with check` exige).

### RPC functions (chamar via `supabase.rpc(name, args)`)

| Função | Retorna | Uso |
|---|---|---|
| `get_balance(p_month?)` | balance, total_income, total_expense | saldo total (ou do mês) |
| `get_period_summary(p_period, p_reference?)` | income, expense, balance, tx_count | day / week / month |
| `get_expenses_by_category(p_month?)` | category_id, name, color, icon, total, tx_count | gráfico pizza |
| `get_monthly_summary(p_end_month, p_months)` | month, income, expense, balance | gráfico mês a mês (termina no mês escolhido) |
| `get_card_summary(p_card_id)` | card_limit, open_bill, paid_in_cycle, available, utilization_percent, cycle_start, cycle_end, ... | dashboard de cartão |
| `get_card_bills(p_card_id)` | bill_month, closes_on, due_on, total, paid, unpaid, is_fully_paid | lista de faturas |
| `get_card_bill_transactions(p_card_id, p_bill_month)` | transações de uma fatura | drill-down |
| `pay_card_bill(p_card_id, p_bill_month?)` | int (qtd. paga) | marca compras como pagas |
| `generate_recurring_for_month(p_month)` | int (qtd. criada) | idempotente |

---

## Convenções de código (siga sempre)

### Arquitetura

1. **Componentes NUNCA importam `supabase` diretamente** — sempre via um service em `src/services/`. (Exceção tolerada apenas para `supabase.auth.*` em `AuthContext` e `ChangePasswordModal`. Se ver isso fora desses dois, é dívida técnica a corrigir.)
2. **Acesso a tabelas vai pelos services** já existentes (`transactionService`, `categoryService`, `cardService`, `recurringService`, `dashboardService`, `weeklyChallengeService`, `goalService`, `noteService`).
3. **Lógica de domínio pesada vai em RPC SQL**, não em JS. Cálculos de saldo, ciclos de cartão, agregações — tudo no Postgres.
4. **Hooks (`use*`) encapsulam o fetching** + estado. Páginas e componentes consomem hooks, não chamam services diretamente quando há um hook equivalente.
5. **`MonthContext` é a fonte de verdade do mês selecionado.** Componentes que mostram dados temporais leem `useMonth()`.

### Estilo e nomenclatura

- Arquivos `.jsx` para componentes React, `.js` para utilitários/hooks/services.
- Componentes em **PascalCase** (`MonthSummary.jsx`), exportados como `default`.
- Hooks com prefixo `use` em camelCase (`useDashboard.js`), exportados como **named export**.
- Services exportados como objeto: `export const transactionService = { list, create, update, remove }`.
- Comentários em português, em blocos JSDoc-style explicando o "por quê", não o "o quê".
- Strings, mensagens de erro, labels — tudo em **português brasileiro**.

### React

- Function components. **Sem class components.**
- `useState` + `useEffect` + `useCallback` + `useMemo` quando precisa estabilizar referências.
- Atualizações otimistas para ações rápidas (ver `useTransactions.togglePaid`) — reverter se o servidor retornar erro.
- Não usar `React.memo` a menos que haja problema de performance medido.
- Modais via padrão `useDisclosure()` + `<Modal>`.

### Datas

- **Sempre** parsear `'YYYY-MM-DD'` como data local, não UTC. Use os helpers de `utils/format.js`. Brasil é UTC-3, então `new Date('2026-08-28')` vira 27/08 às 21h. Bug clássico — **não recriar**.
- Formato de armazenamento: sempre `'YYYY-MM-DD'` (ISO date, sem hora).
- Formato de exibição: pt-BR via `Intl.DateTimeFormat` (a `formatDate()` cuida).

### Dinheiro

- Armazenar como `numeric(12, 2)` no Postgres.
- No JS: número decimal. **Não usar** float arithmetic para divisão de parcelas — use `splitInstallmentAmount()` que trabalha em centavos.
- Formatar com `formatCurrency()` (BRL, pt-BR). Para valores grandes, opção `compact: true`.

---

## Design system (estado atual)

> ⚠️ **Alguns comentários antigos descrevem "neo-brutalismo" (bordas grossas, sombras `4px 4px 0`).**
> **O design FOI atualizado** para um estilo moderno minimalista. Os últimos artefatos do brutalismo (borda preta grossa, cantos retos) saíram em 2026-10-20.
>
> Ao criar UI nova, siga o estilo MODERNO descrito abaixo, não o brutalista.

### Paleta (em `tailwind.config.js`)

- **Accent** (verde-limão refinado): `#b8e94e` (DEFAULT), `#d0f078` (light), `#9bc92e` (dark).
- **Ink** (cinzas Zinc-like, 50→950): tons modernos, frios.
- **Semânticos**: `positive` `#10b981`, `negative` `#ef4444`, `warn` `#f59e0b`.

### Sombras

Sombras suaves, NÃO duras: `shadow-soft`, `shadow-soft-md`, `shadow-soft-lg`, `shadow-soft-xl`, `shadow-glow-accent`.

### Tipografia

Fonte única: **Plus Jakarta Sans** (importada do Google Fonts no `index.html`). Aliases: `font-display`, `font-body`, `font-mono`. Headings com `letter-spacing: -0.025em`.

### Componentes CSS prontos (`styles/index.css`)

`card-flat`, `btn-primary`, `btn-accent`, `btn-ghost`, `btn-danger`, `input-field`, `label`, `stat-number`, `fab`, `glass`. Use estes ao invés de recriar.

### Gradientes

`bg-gradient-dark`, `bg-gradient-accent`, `bg-gradient-card`, `bg-gradient-balance`, `bg-gradient-positive`, `bg-gradient-negative`, `bg-gradient-app`.

### Bordas e raios

`rounded-xl` (0.875rem), `rounded-2xl` (1.25rem), `rounded-3xl` (1.75rem). Nada com fundo, borda ou sombra fica de canto reto — escala por tamanho:

| Elemento | Raio |
|---|---|
| Modal, bottom sheet, card de destaque | `rounded-3xl` |
| Card, painel, lista em caixa (com `overflow-hidden` se tiver faixa/linha colorida dentro) | `rounded-2xl` |
| Input, caixa interna, aviso/erro, toggle segmentado (pista), ícone-quadrado ≥ 40px | `rounded-xl` |
| Botão de ícone 28–40px, segmento do toggle, botão secundário pequeno | `rounded-lg` |
| Caixinha de seleção ~22px, botão de ícone 24px | `rounded-md` |
| Botão principal (`btn-*`), chip, badge/selo, avatar, ponto | `rounded-full` |

Borda: `border` (1px) em `hairline-light`/`ink-200`; selecionado = `border-ink-900` ou `ring-2`. Nunca `border-2 border-ink-900`.

### Ícones ilustrados

Todo ícone que representa um **tema** (página, seção, aba, item de navegação, card, estado vazio) usa `<AppIcon name="…" />` (`components/AppIcon.jsx`), no estilo de `docs/estilo-icones-ideias.md`: squircle com gradiente + objeto central + sombra suave, sem texto. Ícones de **ação/status** (fechar, setas, +, lixeira, check, alertas) continuam `lucide-react`. Cores escolhidas pelo usuário (cartão, meta) e o logo ficam como estão.

Os objetos vêm do Fluent Emoji Flat (Microsoft, MIT; devDependency `@iconify-json/fluent-emoji-flat`). `scripts/build-app-icons.mjs` copia só os usados para `components/appIconArt.js` (gerado, não editar). Ícone novo: acrescente no mapa `ICONS` do script (nome → emoji + duas cores de fundo, com contraste alto e sem "$" ou letras no emoji) e rode `npm run icons`.

### Avatares

Pessoa = `<Avatar seed={…} />` (`components/Avatar.jsx`, DiceBear **Personas**, CC BY 4.0 — crédito no rodapé de Ajustes; desenhado no aparelho, sem rede). Usuário do app: semente via `useAvatars(userIds)` (`hooks/useAvatars.js`, cache compartilhado) — padrão é o próprio `user_id`; "Sortear outro avatar" em Ajustes grava semente nova em `avatars` (`migration_avatars.sql`), e `get_avatars(ids)` mostra a escolha pros outros (viajantes, participantes, quem acompanha, admin). Devedor de cobrança não é usuário: semente = nome em minúsculas. Não voltar pra "inicial do nome em círculo".

### Animações

`animate-slide-up`, `animate-fade-in`, `animate-shimmer`. Classe `stagger` em containers anima filhos em sequência (`> *:nth-child(N)`).

### Responsividade

- **Mobile-first.** Breakpoints: `sm` 640, `md` 768, `lg` 1024, `xl` 1280.
- Mobile usa `BottomNav` + `MobileHeader`; desktop usa `TopNav` (barra no topo).
- Modais são **bottom sheet no mobile, centered no desktop** (`items-end md:items-center`).
- Inputs com `font-size: 16px` no mobile (evita zoom do iOS).
- `min-h-[44px]` em alvos de toque (acessibilidade iOS).
- `env(safe-area-inset-bottom)` em elementos fixos (FAB).

---

## Padrões de erro

- Services lançam exceções (`throw error`) — não retornam `{ error, data }`.
- Componentes envolvem com `try/catch`, mostram mensagem amigável em pt-BR.
- Casos especiais conhecidos:
  - Registro sem confirmação de email: `register()` lança `Error('CONFIRM_EMAIL')` — Login.jsx trata.
  - Falta de `.env`: log no console + UI fica quebrada (não há fallback).

---

## Variáveis de ambiente

Arquivo `.env` no `frontend/` (NÃO committar):

```
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...
```

Lidas em `services/supabase.js` via `import.meta.env`.

---

## Como rodar e fazer deploy

### Local

```bash
cd frontend
npm install
npm run dev          # vite na porta 5173
```

### Build

```bash
npm run build        # gera dist/
npm run preview      # serve dist/ localmente
```

### Deploy

- **Vercel** com framework "vite". `vercel.json` já cuida do rewrite SPA.
- Variáveis de ambiente: configurar `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` no painel.
- Build command: `npm run build`. Output: `dist`.

### Setup do banco (em projeto Supabase novo)

1. Rodar `supabase/schema.sql` no SQL Editor.
2. Rodar as migrations em ordem cronológica (a ordem dos `migration_*.sql` aproxima da ordem real — quando em dúvida, todas são idempotentes).

---

## O que NÃO fazer

- ❌ Sugerir TypeScript, Redux, Zustand, React Query, SWR, axios — o projeto é deliberadamente enxuto.
- ❌ Sugerir backend Node (Express, Next.js API routes, Fastify) — o ponto é não ter backend.
- ❌ Mover lógica de negócio do SQL para o JS (saldo, fatura, ciclo) sem motivo forte.
- ❌ Esconder a `anon key` ou adicionar "camada de segurança" no frontend — RLS já é a camada.
- ❌ Quebrar a regra do saldo (cartão entra como saída imediata).
- ❌ Usar `new Date('YYYY-MM-DD')` direto — usar os helpers do `format.js`.
- ❌ Importar `supabase` em components — usar services.
- ❌ Recriar estilo "brutalista" (borda preta grossa, sombra dura `4px 4px 0`).
- ❌ Reintroduzir Fraunces / Inter / JetBrains Mono — só **Plus Jakarta Sans**.

---

## Dívidas técnicas conhecidas (oportunidades de melhoria)

1. **`TransactionForm.jsx` e `ChangePasswordModal.jsx` chamam `supabase` diretamente** — devem passar pelos services.
2. Não há `.env.example` no repo.
3. Migrations não têm numeração — recomendável renomear para `001_paid.sql`, `002_monthly.sql`, etc.
4. Lógica grande em alguns componentes (`Recurring.jsx` ~48KB, `Cards.jsx` ~36KB, `BatchTransactionForm.jsx` ~24KB). Considerar quebrar em subcomponentes.

---

## Quando pedir mais contexto

- Antes de mexer em RPC SQL: leia `schema.sql` + a migration mais recente do tema (e.g. `migration_card_bill_by_month.sql` antes de mexer em cartão).
- Antes de mexer em form de transação: revisitar a interação entre parcelamento, recorrência e pagamento via cartão (estes são mutuamente exclusivos em alguns casos).
- Antes de mexer em datas/timezone: ler os comentários em `utils/format.js` sobre o bug clássico UTC-3.
