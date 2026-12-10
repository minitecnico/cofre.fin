/**
 * IPVA — calendário por final de placa.
 *
 * Não existe API pública: cada Sefaz publica o seu calendário por decreto/
 * resolução, em geral entre novembro e janeiro. Aqui só entra o que foi
 * conferido na fonte oficial (`source`). UF sem calendário cadastrado → a tela
 * mostra o link de consulta e aceita o vencimento digitado à mão (vehicles.ipva_due).
 *
 * Datas = cota única / 1ª parcela de automóveis (caminhões costumam ter
 * calendário próprio). Pra atualizar: acrescente o ano com as UFs conferidas.
 */
export const IPVA_CALENDARS = {
  2027: {
    SP: {
      // Agência SP, 2026-11: final 1 em 11/01 … final 0 em 22/01
      dates: { 1: '2027-01-11', 2: '2027-01-12', 3: '2027-01-13', 4: '2027-01-14', 5: '2027-01-15',
        6: '2027-01-18', 7: '2027-01-19', 8: '2027-01-20', 9: '2027-01-21', 0: '2027-01-22' },
      note: 'À vista em janeiro com 3% de desconto, ou em até 5 parcelas sem desconto.',
      source: 'https://www.agenciasp.sp.gov.br/desenvolvimento/ipva-2027-sp-divulga-calendario-com-desconto-de-3-em-janeiro-e-pagamento-em-ate-cinco-parcelas/',
    },
    PR: {
      // Resolução Sefa nº 1.237 (2026-12-02)
      dates: { 1: '2027-01-12', 2: '2027-01-12', 3: '2027-01-13', 4: '2027-01-13', 5: '2027-01-14',
        6: '2027-01-14', 7: '2027-01-15', 8: '2027-01-15', 9: '2027-01-18', 0: '2027-01-18' },
      note: 'À vista com 6% de desconto, ou em até 5 parcelas (janeiro a maio) sem desconto.',
      source: 'https://www.parana.pr.gov.br/aen/Noticia/Estado-divulga-calendario-de-vencimentos-do-IPVA-2027-confira-datas',
    },
  },
};

export const BR_UFS = [
  ['AC', 'Acre'], ['AL', 'Alagoas'], ['AP', 'Amapá'], ['AM', 'Amazonas'], ['BA', 'Bahia'],
  ['CE', 'Ceará'], ['DF', 'Distrito Federal'], ['ES', 'Espírito Santo'], ['GO', 'Goiás'],
  ['MA', 'Maranhão'], ['MT', 'Mato Grosso'], ['MS', 'Mato Grosso do Sul'], ['MG', 'Minas Gerais'],
  ['PA', 'Pará'], ['PB', 'Paraíba'], ['PR', 'Paraná'], ['PE', 'Pernambuco'], ['PI', 'Piauí'],
  ['RJ', 'Rio de Janeiro'], ['RN', 'Rio Grande do Norte'], ['RS', 'Rio Grande do Sul'],
  ['RO', 'Rondônia'], ['RR', 'Roraima'], ['SC', 'Santa Catarina'], ['SP', 'São Paulo'],
  ['SE', 'Sergipe'], ['TO', 'Tocantins'],
].map(([value, name]) => ({ value, label: `${value} — ${name}`, name }));
