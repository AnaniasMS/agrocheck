# AGROCHECK – Avaliação da Qualidade do Plantio Mecanizado

Usina Alto Alegre S/A — Unidade Floresta — Auditoria Operacional (AUDI).

Aplicativo web instalável (PWA), responsivo para computador, tablet e celular
Android (celular pequeno/grande, tablet e PC: formulários em 1 coluna no
celular e mais colunas no PC, tabelas de amostras com rolagem horizontal
contida sem estourar a tela, abas roláveis, cabeçalho com a logo AgroSM sem
apertar e botões com toque fácil), com coleta em campo **offline**. Pronto para publicar no GitHub Pages:
basta enviar todos os arquivos desta pasta (exceto `testes/`, opcional) para a
raiz do repositório e ativar o Pages na branch principal.

## Arquivos

- `index.html` — aplicativo completo (interface dos 8 módulos).
- `404.html` — cópia idêntica do `index.html` (links diretos no GitHub Pages).
- `agrocheck-core.js` — núcleo de cálculos (padrões, conformidade, classificação).
- `manifest.webmanifest`, `sw.js`, `icon-192.png`, `icon-512.png` — instalação PWA e offline (ícones gerados do logo AgroSM).
- `logo-agrosm.png` — logo AgroSM (verde escuro/verde cana e dourado) exibido no cabeçalho do app; as cores do aplicativo seguem essa paleta. O relatório/PDF mantém o formato oficial da usina.
- `testes/teste-calculos.js` — testes dos cálculos, limite de 50/migração/conformidade de cada módulo (`node testes/teste-calculos.js`).
- `testes/teste-interface.js` — smoke test da interface (`node testes/teste-interface.js`).

## O que funciona

1. **Identificação** — número automático (AG-AAAA-0001), data e dia da semana,
   unidade, Setor/Lote (um campo só, nesta forma — ex.: “Floresta / Lote 12”; por dentro, setor e lote seguem guardados separados, sem apagar dados antigos), talhão, nomenclatura, distância (km), áreas (ha),
   variedade, cana-soca, tipo de plantio, idade (meses), colheita, porte (m)
   e GPS opcional (sem campo de observações — excluído a pedido em
   30/12/2026 de todas as telas e do relatório; valores antigos já
   guardados não são apagados, só não são mais exibidos/editados). Setores/lotes/talhões/variedades são reutilizáveis.
2. **Muda (TCPM)** — até **50 amostras de muda por inspeção** (lista própria:
   adicionar, editar, excluir (sem opção de duplicar, removida a pedido em 30/12/2026), com aviso ao atingir o limite).
   Código, altura (cm), diâmetro 16–32 mm, total de gemas,
   brocadas ≤10% e intumescidas ≤10%. **Gemas viáveis não é
   campo editável** (removido a pedido e não voltou): como o formulário
   oficial FSG-AUDI-0004 traz o item (≥80%), ele é **calculado
   automaticamente** = total de gemas − brocadas − intumescidas (nunca
   abaixo de zero; sem total, em branco) e entra na conformidade, na
   tabela e no relatório; valores antigos já guardados não são apagados,
   mas o exibido/usado é o calculado. Percentuais automáticos
   por amostra e médias/conformidade do módulo sobre todas as amostras.
   Botão **“💾 Salvar amostra”** após os campos: salva na hora (o salvamento
   automático ao digitar continua), mostra “Amostra salva às HH:MM:SS”,
   prepara a próxima amostra em branco (código automático, até 50; amostra
   atual vazia ou limite atingido não cria nova) e volta o foco para o
   campo **Altura**, pronto para a próxima.
   **Coleta sequencial por indicador** (painel no topo do módulo, mesmo
   critério da Sulcação): **Altura (50) → Diâmetro (50) → Total de gemas
   (50) → Gemas brocadas (50) → Gemas intumescidas (50)**, uma amostra por
   vez, com **“💾 Salvar e próxima”**/Enter, contador “X de 50”, foco de
   volta ao campo, **“Pular sem preencher”**, **“Anterior”** e botões de
   etapa com contagem para voltar e corrigir; cada valor entra na amostra
   **M01–M50** correspondente, salvando automaticamente, sem apagar os
   outros indicadores. Ao fim da última etapa, mostra a conclusão. A
   edição individual pela tabela/formulário continua.
3. **Sulcação e Cobrição (TCPL)** — mesmo critério: até **50 amostras**
   próprias por inspeção. Profundidade 15–25 cm, cobrição 5–12 cm,
   paralelismo 1,50–1,70 m (sem campo de projeto de
   sulcação — removido a pedido; valores antigos já guardados não são
   apagados, mas não são exibidos nem usados). Sulcação, cobrição e
   paralelismo são editáveis individualmente em cada amostra.
   **Coleta sequencial por indicador** (painel no topo do módulo):
   primeiro as **50 amostras de Profundidade da sulcação** (uma por vez,
   **“💾 Salvar e próxima”** ou Enter, contador “Profundidade: X de 50”,
   foco de volta ao campo); ao terminar as 50, avança automaticamente
   para a **Cobrição** (50) e depois para o **Paralelismo** (50), nessa
   ordem. Cada valor entra na amostra **S01–S50** correspondente,
   salvando automaticamente ao digitar, sem apagar os outros indicadores
   já preenchidos. Campo vazio não avança como preenchido — **“Pular sem
   preencher”** avança sem contar como preenchido, **“Anterior”** volta
   uma posição e os botões de etapa (com contagem de preenchidos) voltam
   a uma etapa para corrigir. Ao fim do paralelismo, mostra a conclusão
   das 3 etapas. A edição individual pela tabela/formulário continua.
   Botão **“💾 Salvar amostra”** após os campos, igual ao da Muda: confirma
   “Amostra salva às HH:MM:SS”, prepara a próxima em branco (código
   automático; amostra vazia ou limite de 50 não cria nova) e volta o foco
   para **Profundidade da sulcação**.
4. **Tolete (TCPL)** — até **50 amostras** próprias por inspeção.
   Comprimento 30–45 cm, 2–4 gemas, viáveis ≥80%, danos
   (arranquio/rachadura/broca) e intumescidas ≤5% cada, com percentuais
   automáticos por amostra. **Gemas viáveis não é editável: é calculado
   automaticamente** = número de gemas − danos por arranquio − danos por
   rachadura − danos por broca − gemas intumescidas (nunca abaixo de
   zero; sem o número de gemas, fica em branco), atualizando na hora
   conforme os danos são editados — na edição individual, na coleta
   sequencial, na tabela e no relatório. Valor antigo já salvo não é
   apagado do armazenamento, mas o exibido/usado é o calculado quando há
   base. Botão **“💾 Salvar amostra”** após os campos,
   igual ao da Muda (confirmação com horário, próxima em branco com código
   automático, vazia/limite de 50 sem criar nova) e foco de volta para
   **Comprimento do tolete**.
   **Coleta sequencial por indicador** (painel no topo do módulo, mesmo
   critério): **Comprimento (50) → Número de gemas (50) → Danos por
   arranquio (50) → Danos por rachadura (50) → Danos por broca (50) →
   Gemas intumescidas (50)** (gemas viáveis fora da sequência, aparecendo
   calculado automaticamente), com contador, Salvar e
   próxima/Enter, foco de volta ao campo, pular sem preencher, anterior e
   botões de etapa; valores nas amostras **T01–T50** correspondentes. O
   campo **Total avaliado** não entra na sequência: continua editável
   individualmente, e o denominador dos percentuais segue configurável
   pelo Administrador; sem o Total avaliado preenchido, os percentuais usam o número de gemas da própria amostra (mesma base das gemas viáveis calculadas), para os danos editados sempre aparecerem na tabela (quantidade e %), no resultado, no resumo e no relatório.
5. **Distribuição (TCPL)** — até **50 amostras** próprias por inspeção.
   Gemas viáveis/m 10–30, cana 1,2–3,0 kg/m/L (unidade marcada como
   pendente de validação, como no prompt), 10–25 t/ha. **Total de gemas
   por metro e Cana plantada (t/ha) não são editáveis: são calculados
   automaticamente** — total = gemas viáveis + gemas inviáveis (sem
   nenhum dos dois, fica em branco; com só um, o outro conta como 0) e
   cana (t/ha) = **Peso (kg/m/L) × 8.000 ÷ 1.000** (ou seja, × 8; ex.:
   peso 2,0 kg/m/L → 16,0 t/ha; sem peso, fica em branco) — atualizando
   na hora conforme viáveis, inviáveis e peso são editados, na edição
   individual, na coleta sequencial, na tabela e no relatório (a
   conformidade 10–25 t/ha usa o calculado). Valores antigos já salvos
   não são apagados do armazenamento, mas o exibido/usado é o calculado
   quando há base. Botão **“💾 Salvar amostra”** após os campos, igual ao
   da Muda (confirmação com horário, próxima em branco com código
   automático, vazia/limite de 50 sem criar nova) e foco de volta para
   **Gemas viáveis por metro linear**.
   **Coleta sequencial por indicador** (painel no topo do módulo, mesmo
   critério): **Gemas viáveis (50) → Gemas inviáveis (50) → Peso da cana
   (50)** (total de gemas por metro e cana (t/ha) fora da sequência,
   aparecendo calculados automaticamente), com contador,
   Salvar e próxima/Enter, foco de volta ao campo, pular sem preencher,
   anterior e botões de etapa; valores nas amostras **D01–D50**
   correspondentes.

   Nos módulos 2 a 5 (e também na Identificação, nas Fotos e nos
   responsáveis do relatório), o campo **salva automaticamente assim que é
   preenchido**, com indicação “💾 Salvo automaticamente
   às HH:MM:SS” — o botão “💾 Salvar amostra” dos módulos 2 a 5 não muda
   isso: ele confirma o salvamento, prepara a próxima amostra em branco e
   devolve o foco ao primeiro campo de cada módulo (desabilitado em somente
   leitura). Contador “X de 50”, limite honesto (nada é apagado ao
   atingir 50) e preenchimento parcial permitido; indicador sem dados não
   entra na média nem é classificado. Inspeções antigas, com as seções
   dentro da amostra geral, são migradas para a lista de cada módulo sem
   apagar os dados antigos e sem duplicar.
6. **Amostras** — **resumo** das quatro listas (muda, sulcação, tolete e
   distribuição, cada uma “X de 50”, com conformidade e classificação por
   módulo) e média, menor, maior, dentro/abaixo/acima e conformidade por
   indicador. Não é uma quinta lista: não conta amostra em dobro.
7. **Fotos** — até 8 por inspeção, câmera ou galeria, legenda, módulo, amostra
   (de qualquer um dos módulos 2 a 5), talhão, data e GPS opcional.
   Entram no relatório.
8. **Dashboard e Relatórios** — totais, talhões, área, conformidade média,
   não conformidades, gráficos por módulo/talhão/Setor/Lote, evolução, filtros por
   data/Setor/Lote/talhão/variedade e **relatório imprimível no modelo
   oficial FSG-AUDI-0004 / R-00** (Usina Alto Alegre S/A-Açúcar e Álcool,
   Unidade Floresta, Auditoria Operacional-AUDI): página 1 (A4 retrato) com
   cabeçalho, **CLASSIFICAÇÃO GERAL** com legenda (Ótimo 90–100 / Bom 70–90 /
   Regular 50–70 / Ruim 0–50) e gráfico velocímetro, Pontos Positivos e
   Pontos de atenção, quadro do **LOCAL** (nomenclatura, dist. (km), área
   plantada (ha), % área carreador, área útil (ha), talhões avaliados,
   representa %, local, cana soca, variedade, idade (m), colheita no talhão,
   distância (km), porte da cana (m) — campo sem correspondente
   no app fica com traço, sem inventar), **RESULTADOS** por módulo (itens de
   inspeção, parâmetros da qualidade/padrão em azul, % fora padrão,
   % padrão, status (nessa ordem, como o modelo)
   e gráfico velocímetro com legenda ao lado de cada módulo), legenda e
   assinaturas **RESPONSÁVEL TÉCNICO / RESPONSÁVEL PELA UF**; página 2 (A4
   retrato) com **Foto 01 a Foto 08** em grade de 2 colunas com legenda;
   página 3 (A4 retrato, como todas as folhas — nenhuma em paisagem)
   **DADOS COLETADOS NA INSPEÇÃO DO PLANTIO MECANIZADO** em **uma só
   folha vertical**, com as colunas dos 4 módulos lado a lado (código,
   nomenclatura, talhão, amostra; muda, sulcação/cobrição, tolete e
   distribuição, com os campos calculados), as 50 amostras em linhas,
   agrupamentos por extenso (Procedência e Qualidade da Muda (TCPM) etc.,
   subgrupo Danos na Gema por Tolete), cabeçalhos horizontais quebrados,
   margens mínimas e fonte compacta para caber sem cortar coluna nem
   linha; bloco de parâmetros colorido como o modelo (quantidade cinza,
   parâmetros amarelo/azul, dentro/abaixo/acima em verde); linhas **QUANTIDADE** e
   **MÉDIA** e bloco **PARÂMETROS DA QUALIDADE** (dentro do esperado /
   abaixo do limite inferior / acima do limite superior por coluna) na
   mesma folha. Rodapé com Pag. x/3 e FSG-AUDI-0004 / R-00.
   Sem folha em branco: a quebra é antes de cada folha (exceto a 1ª),
   coincidindo com a margem menor da folha de dados. Sem dados, traços
   honestos (nunca 100% inventado). Para PDF: imprimir →
   “Salvar como PDF”.

Classificação: ÓTIMO 90–100%, BOM 70–<90%, REGULAR 50–<70%, RUIM <50%.
Conformidade geral = média dos indicadores com dados, pesos iguais.
Inspeção finalizada fica travada; reabrir exige motivo e fica no histórico.
Salvamento automático local e retomada de inspeção inacabada.

## Limitações honestas (importante)

- **Sem nuvem nesta versão.** Não foi criado banco Supabase novo (limite de
  projetos gratuitos). Os dados ficam **somente neste aparelho** (navegador).
  Limpar os dados do navegador ou trocar de aparelho apaga as inspeções.
- **Backup/sincronização manual:** use **Exportar backup (JSON)** na tela de
  Inspeções e **Importar** no outro aparelho. A importação não duplica
  (mesma inspeção só entra se for mais nova).
- **Login/perfis são controle local**, sem senha e sem segurança real:
  Administrador/Auditor/Responsável técnico/Consulta gerencial apenas liberam
  ou travam a edição neste aparelho. Não é autenticação de servidor nem RLS.
- **Denominador do tolete:** o Administrador configura na tela de Inspeções
  (campo “Total avaliado” de cada amostra ou número de gemas). Como o Total
  avaliado não entra na coleta sequencial, sem ele preenchido os percentuais
  usam o número de gemas da própria amostra — assim arranquio, rachadura,
  broca e intumescidas editados sempre aparecem (quantidade e %) na tabela,
  no resultado da amostra, no resumo e no relatório.
- Fotos são reduzidas (máx. 1280 px) para caber no armazenamento do aparelho;
  muitas inspeções com fotos podem encher a memória — exporte o backup.
- GPS, câmera e instalação dependem de permissão do aparelho/navegador.
- Nenhum dado de exemplo é criado: o app abre vazio.

## Próximo passo possível (quando houver vaga/decisão)

Ligar a um Supabase (tabelas de inspeções/amostras/fotos, autenticação real e
RLS por perfil) para sincronização automática entre aparelhos e consulta
gerencial centralizada. Isso exige criar o projeto e as contas — decisão do
responsável, não feita automaticamente.
