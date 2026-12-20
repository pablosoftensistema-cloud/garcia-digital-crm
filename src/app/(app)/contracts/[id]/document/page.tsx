import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PrintButton } from "@/components/print-button";
import { quoteTotals } from "@/lib/quotes";
import { methodLabel } from "@/lib/form";
import { formatBRL, formatDate, formatDocument } from "@/lib/utils";
import { SIGNER_ROLE_LABEL } from "@/lib/cpf";

const Blank = ({ label }: { label: string }) => (
  <mark className="print-exact rounded bg-yellow-200 px-1 text-ink">[{label}]</mark>
);
const fill = (v: string | null | undefined, label: string) => (v && v.trim() ? v : <Blank label={label} />);

export default async function ContractDocumentPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const { id } = await params;
  const supabase = await createClient();

  const { data: c } = await supabase.from("contracts").select("*, clients(*)").eq("id", id).single();
  if (!c) notFound();
  const [{ data: lines }, { data: q }, { data: co }] = await Promise.all([
    c.quote_id ? supabase.from("quote_items").select("*").eq("quote_id", c.quote_id).order("position") : Promise.resolve({ data: [] }),
    c.quote_id ? supabase.from("quotes").select("discount, number").eq("id", c.quote_id).single() : Promise.resolve({ data: null }),
    supabase.from("company_settings").select("*").eq("id", true).single(),
  ]);
  const { data: signatureRows } = await supabase
    .from("contract_signatures")
    .select("signer_name, signer_document, signature_data, signed_at, signer_role, document_hash")
    .eq("contract_id", id)
    .order("signed_at", { ascending: true });
  const signature = signatureRows?.[0] ?? null;

  const cl = c.clients as {
    name: string; type: string; document: string | null; email: string | null; phone: string | null;
    street: string | null; number: string | null; complement: string | null; district: string | null;
    city: string | null; state: string | null; zip: string | null;
  };
  const clientAddress = [cl.street, cl.number, cl.complement, cl.district, cl.city && `${cl.city}${cl.state ? `/${cl.state}` : ""}`, cl.zip && `CEP ${cl.zip}`]
    .filter(Boolean).join(", ");
  const companyAddress = co?.address ? `${co.address}${co.city ? `, ${co.city}` : ""}${co.state ? `/${co.state}` : ""}` : "";

  const items = (lines ?? []).map((l) => ({ ...l, quantity: Number(l.quantity), unit_price: Number(l.unit_price) }));
  const t = quoteTotals(items, Number(q?.discount ?? 0));
  const monthly = Number(c.monthly_value);
  const setup = Number(c.setup_value);
  const dueDay = c.start_date ? Number(c.start_date.slice(8, 10)) : 10;
  const signDate = c.start_date ?? new Date().toISOString().slice(0, 10);
  const longDate = new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeZone: "America/Sao_Paulo" }).format(new Date(`${signDate}T12:00:00-03:00`));
  const court = co?.court_city || co?.city;

  const missing = [
    !co?.cnpj && "CNPJ da empresa", !companyAddress && "endereço da empresa", !co?.representative_name && "representante da empresa",
    !cl.document && "CPF/CNPJ do cliente", !clientAddress && "endereço do cliente",
  ].filter(Boolean) as string[];

  const payText = c.payment_method
    ? `${methodLabel(c.payment_method)}${c.installments > 1 ? `, em ${c.installments} parcelas` : ""}`
    : "Pix, cartão ou dinheiro, conforme combinado entre as partes";

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 space-y-3 print:hidden">
        <div className="flex items-center justify-between">
          <Link href={`/contracts/${id}`} className="text-sm text-ink-soft hover:underline">← Voltar ao contrato</Link>
          <PrintButton label="Imprimir / salvar em PDF" />
        </div>
        {missing.length > 0 && (
          <p className="rounded-md bg-warn-tint p-3 text-sm text-warn">
            Faltam dados para o contrato ficar completo: {missing.join(", ")}. Preencha em <Link href="/settings/company" className="underline">Dados da empresa</Link> e na ficha do cliente. Os campos pendentes aparecem destacados em amarelo.
          </p>
        )}
        <p className="rounded-md bg-paper p-3 text-xs text-ink-soft">
          Este é um modelo padrão de contrato de prestação de serviços, criado como ponto de partida. Recomendamos que um advogado revise o texto antes do uso, porque ele não substitui orientação jurídica.
        </p>
      </div>

      <article className="space-y-5 rounded-lg border border-line bg-white p-10 text-[13px] leading-relaxed print:rounded-none print:border-0 print:p-0">
        <header className="print-exact -mx-10 -mt-10 mb-2 flex items-center justify-between gap-4 rounded-t-lg bg-black px-10 py-4 text-white print:mx-0 print:mt-0 print:rounded-none print:px-6">
          <img src="/logo-dark.png" alt="Garcia Digital" className="h-16 w-auto" />
          <p className="text-right text-xs text-white/70">{q?.number ? `Ref. orçamento ${q.number}` : "Contrato de serviços"}</p>
        </header>

        <h1 className="text-center text-base font-bold uppercase">Contrato de Prestação de Serviços</h1>

        <section className="space-y-2 text-justify">
          <p>
            <strong>CONTRATADA:</strong> <strong>{fill(co?.legal_name || co?.trade_name, "razão social")}</strong>, pessoa jurídica de direito privado,
            inscrita no CNPJ sob o nº {fill(co?.cnpj, "CNPJ")}, com sede em {fill(companyAddress, "endereço da empresa")},
            neste ato representada por {fill(co?.representative_name, "representante")}, {co?.representative_role || "sócio-administrador"},
            CPF nº {fill(co?.representative_document, "CPF do representante")}
            {co?.representative2_name ? <>, e por {co.representative2_name}, {co?.representative2_role || "CEO"}{co?.representative2_document ? <>, CPF nº {co.representative2_document}</> : null}</> : null},
            doravante denominada simplesmente <strong>CONTRATADA</strong>.
          </p>
          <p>
            <strong>CONTRATANTE:</strong> <strong>{cl.name}</strong>,{" "}
            {cl.type === "pj" ? "pessoa jurídica de direito privado, inscrita no CNPJ" : "pessoa física, inscrita no CPF"} sob o nº{" "}
            {cl.document ? formatDocument(cl.document) : <Blank label="CPF/CNPJ do cliente" />},{" "}
            {cl.type === "pj" ? "com sede em" : "residente e domiciliado(a) em"} {fill(clientAddress, "endereço do cliente")}
            {cl.type === "pj" ? ", neste ato representada por seu responsável legal" : ""}
            {cl.email ? `, e-mail ${cl.email}` : ""}{cl.phone ? `, telefone ${cl.phone}` : ""}, doravante denominada simplesmente <strong>CONTRATANTE</strong>.
          </p>
          <p>As partes acima identificadas têm entre si justo e contratado o presente Contrato de Prestação de Serviços, que se regerá pelas cláusulas e condições a seguir.</p>
        </section>

        <section className="space-y-2 text-justify">
          <h2 className="font-bold">CLÁUSULA 1ª – DO OBJETO</h2>
          <p>1.1. O presente contrato tem por objeto a prestação, pela CONTRATADA à CONTRATANTE, dos seguintes serviços:</p>
          {items.length > 0 ? (
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-ink-mute text-left">
                  <th className="py-1 font-semibold">Serviço</th><th className="py-1 text-right font-semibold">Qtd</th>
                  <th className="py-1 text-right font-semibold">Valor unitário</th><th className="py-1 text-right font-semibold">Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {items.map((i) => (
                  <tr key={i.id} className="border-b border-line">
                    <td className="py-1 pr-2">{i.description}{i.recurring ? " (mensal)" : ""}</td>
                    <td className="py-1 text-right">{i.quantity}</td>
                    <td className="py-1 text-right">{formatBRL(i.unit_price)}</td>
                    <td className="py-1 text-right">{formatBRL(i.quantity * i.unit_price)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="pl-4"><strong>{c.title}</strong>{c.description ? ` — ${c.description}` : ""}.</p>
          )}
          {items.length > 0 && c.description && <p className="whitespace-pre-wrap pl-4">{c.description}</p>}
          <p>1.2. Qualquer serviço, funcionalidade ou alteração de escopo não descrito nesta cláusula será objeto de novo orçamento, a ser aprovado por escrito pela CONTRATANTE antes de sua execução.</p>
        </section>

        <section className="space-y-2 text-justify">
          <h2 className="font-bold">CLÁUSULA 2ª – DA VIGÊNCIA</h2>
          <p>
            2.1. Este contrato entra em vigor em <strong>{formatDate(c.start_date ?? signDate)}</strong>
            {c.end_date ? <> e vigorará até <strong>{formatDate(c.end_date)}</strong>.</> : monthly > 0
              ? <> e vigorará por prazo indeterminado, podendo ser encerrado por qualquer das partes nos termos da Cláusula 9ª.</>
              : <> e vigorará até a conclusão e a entrega dos serviços contratados e o pagamento integral dos valores devidos.</>}
          </p>
        </section>

        <section className="space-y-2 text-justify">
          <h2 className="font-bold">CLÁUSULA 3ª – DO VALOR E DA FORMA DE PAGAMENTO</h2>
          {setup > 0 && (
            <p>
              3.1. Pelos serviços de execução única, a CONTRATANTE pagará à CONTRATADA o valor total de <strong>{formatBRL(setup)}</strong>
              {t.discount > 0 ? ` (já considerado o desconto de ${formatBRL(t.discount)})` : ""}, por meio de <strong>{payText}</strong>.
            </p>
          )}
          {monthly > 0 && (
            <p>
              {setup > 0 ? "3.2" : "3.1"}. Pelos serviços de natureza recorrente, a CONTRATANTE pagará à CONTRATADA a mensalidade de <strong>{formatBRL(monthly)}</strong>,
              com vencimento todo dia <strong>{dueDay}</strong> de cada mês, por meio de <strong>{payText}</strong>.
            </p>
          )}
          {setup <= 0 && monthly <= 0 && <p>3.1. O valor e a forma de pagamento serão os acordados entre as partes por escrito.</p>}
          {co?.pix_key && <p>3.{setup > 0 && monthly > 0 ? "3" : "2"}. Para pagamentos via Pix, utilizar a chave: <strong>{co.pix_key}</strong>.</p>}
          <p>
            3.{setup > 0 && monthly > 0 ? (co?.pix_key ? "4" : "3") : co?.pix_key ? "3" : "2"}. O atraso no pagamento sujeitará a CONTRATANTE a multa de 2% (dois por cento) sobre o valor em atraso, acrescida de juros de mora de 1% (um por cento) ao mês, calculados proporcionalmente aos dias de atraso.
          </p>
          <p>
            3.{setup > 0 && monthly > 0 ? (co?.pix_key ? "5" : "4") : co?.pix_key ? "4" : "3"}. Persistindo a inadimplência por mais de 15 (quinze) dias, a CONTRATADA poderá suspender a prestação dos serviços até a regularização, sem que isso gere qualquer penalidade ou indenização.
          </p>
        </section>

        <section className="space-y-2 text-justify">
          <h2 className="font-bold">CLÁUSULA 4ª – DAS OBRIGAÇÕES DA CONTRATADA</h2>
          <p>4.1. Executar os serviços com qualidade técnica e dentro dos prazos acordados, empregando profissionais e recursos adequados.</p>
          <p>4.2. Manter a CONTRATANTE informada sobre o andamento dos trabalhos e submeter as entregas à aprovação sempre que necessário.</p>
          <p>4.3. Zelar pelo sigilo das informações recebidas da CONTRATANTE, nos termos da Cláusula 7ª.</p>
        </section>

        <section className="space-y-2 text-justify">
          <h2 className="font-bold">CLÁUSULA 5ª – DAS OBRIGAÇÕES DA CONTRATANTE</h2>
          <p>5.1. Efetuar os pagamentos nas datas e condições previstas na Cláusula 3ª.</p>
          <p>5.2. Fornecer, em tempo hábil, as informações, os materiais, os acessos e as aprovações necessários à execução dos serviços. Atrasos nesse fornecimento prorrogam, na mesma medida, os prazos de entrega.</p>
          <p>5.3. Responsabilizar-se pela veracidade e pela licitude dos conteúdos, imagens, marcas e demais materiais por ela fornecidos, inclusive quanto a direitos de terceiros.</p>
        </section>

        <section className="space-y-2 text-justify">
          <h2 className="font-bold">CLÁUSULA 6ª – DA PROPRIEDADE INTELECTUAL</h2>
          <p>6.1. Após a quitação integral dos valores devidos, os direitos patrimoniais sobre os materiais desenvolvidos especificamente para a CONTRATANTE neste contrato serão a ela transferidos, ressalvados softwares, bibliotecas, ferramentas e componentes de terceiros ou de uso comum da CONTRATADA, que continuam sujeitos às suas respectivas licenças.</p>
          <p>6.2. A CONTRATADA poderá citar o projeto realizado em seu portfólio e em suas divulgações, salvo manifestação contrária e por escrito da CONTRATANTE.</p>
        </section>

        <section className="space-y-2 text-justify">
          <h2 className="font-bold">CLÁUSULA 7ª – DA CONFIDENCIALIDADE E DA PROTEÇÃO DE DADOS</h2>
          <p>7.1. As partes comprometem-se a manter sigilo sobre as informações confidenciais a que tiverem acesso em razão deste contrato, não as divulgando a terceiros sem autorização, obrigação que subsiste após o término do contrato.</p>
          <p>7.2. As partes tratarão os dados pessoais envolvidos na execução deste contrato em conformidade com a Lei nº 13.709/2018 (Lei Geral de Proteção de Dados), utilizando-os apenas para as finalidades aqui previstas.</p>
        </section>

        <section className="space-y-2 text-justify">
          <h2 className="font-bold">CLÁUSULA 8ª – DA GARANTIA E DO SUPORTE</h2>
          <p>8.1. A CONTRATADA corrigirá, sem custo adicional, falhas de execução dos serviços entregues que sejam comunicadas pela CONTRATANTE em até 30 (trinta) dias após a entrega.</p>
          <p>8.2. Manutenção, suporte contínuo e novas funcionalidades somente serão devidos se expressamente contratados na Cláusula 1ª.</p>
        </section>

        <section className="space-y-2 text-justify">
          <h2 className="font-bold">CLÁUSULA 9ª – DA RESCISÃO</h2>
          <p>9.1. Os serviços de natureza recorrente poderão ser encerrados por qualquer das partes mediante aviso prévio, por escrito, de 30 (trinta) dias.</p>
          <p>9.2. O descumprimento de qualquer cláusula por uma das partes autoriza a outra a rescindir o contrato, se a falta não for sanada em até 10 (dez) dias após notificação por escrito.</p>
          <p>9.3. Em qualquer hipótese de rescisão, permanecem devidos os valores correspondentes aos serviços já executados e entregues até a data do encerramento.</p>
        </section>

        <section className="space-y-2 text-justify">
          <h2 className="font-bold">CLÁUSULA 10ª – DAS DISPOSIÇÕES GERAIS</h2>
          <p>10.1. Este contrato representa o acordo integral entre as partes e somente poderá ser alterado por escrito, de comum acordo.</p>
          <p>10.2. A tolerância de uma parte quanto ao descumprimento de qualquer obrigação pela outra não constituirá novação nem renúncia de direitos.</p>
          <p>10.3. As comunicações entre as partes poderão ser feitas por e-mail ou aplicativo de mensagens, nos contatos informados neste contrato, e terão validade para todos os efeitos.</p>
          <p>10.4. As partes reconhecem a validade da assinatura eletrônica deste instrumento, nos termos da legislação vigente.</p>
        </section>

        <section className="space-y-2 text-justify">
          <h2 className="font-bold">CLÁUSULA 11ª – DO FORO</h2>
          <p>11.1. Fica eleito o foro da comarca de {fill(court, "cidade do foro")} para dirimir quaisquer dúvidas ou controvérsias decorrentes deste contrato, com renúncia a qualquer outro, por mais privilegiado que seja.</p>
        </section>

        <p className="text-justify">E, por estarem assim justas e contratadas, as partes assinam o presente instrumento em 2 (duas) vias de igual teor, na presença de 2 (duas) testemunhas.</p>
        <p className="text-center">{fill(co?.city, "cidade")}, {longDate}.</p>

        <section className="grid gap-10 pt-8 sm:grid-cols-2" style={{ breakInside: "avoid" }}>
          <div className="text-center">
            <div className="border-t border-ink pt-1">
              <p className="font-semibold">{co?.legal_name || co?.trade_name || "CONTRATADA"}</p>
              <p className="text-xs">{co?.representative_name || <Blank label="representante" />}{co?.representative_role ? ` — ${co.representative_role}` : ""}</p>
              {co?.representative2_name && <p className="text-xs">{co.representative2_name} — {co?.representative2_role || "CEO"}</p>}
              <p className="text-xs">CONTRATADA</p>
            </div>
          </div>
          <div className="text-center">
            {signature && (
              <div className="mb-1">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={signature.signature_data} alt={`Assinatura de ${signature.signer_name}`}
                  className="mx-auto max-h-20 w-auto" />
                <p className="text-[11px] text-ink-soft">
                  Assinado eletronicamente por {signature.signer_name} em{" "}
                  {new Date(signature.signed_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}
                </p>
              </div>
            )}
            <div className="border-t border-ink pt-1">
              <p className="font-semibold">{cl.name}</p>
              <p className="text-xs">{cl.document ? formatDocument(cl.document) : <Blank label="CPF/CNPJ" />}</p>
              <p className="text-xs">CONTRATANTE</p>
            </div>
          </div>
          {[1, 2].map((n) => (
            <div key={n} className="text-center">
              <div className="border-t border-ink pt-1 text-xs">
                <p>Testemunha {n}</p><p>Nome:</p><p>CPF:</p>
              </div>
            </div>
          ))}
        </section>

        {(signatureRows ?? []).length > 0 && (
          <section className="space-y-3 pt-8" style={{ breakInside: "avoid" }}>
            <h2 className="font-bold">ASSINATURAS ELETRÔNICAS REGISTRADAS</h2>
            <div className="grid gap-6 sm:grid-cols-3">
              {(signatureRows ?? []).map((sig, i) => (
                <div key={i} className="text-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={sig.signature_data} alt={`Assinatura de ${sig.signer_name}`}
                    className="mx-auto max-h-16 w-auto" />
                  <div className="border-t border-ink pt-1">
                    <p className="text-sm font-semibold">{sig.signer_name}</p>
                    <p className="text-xs">
                      {sig.signer_role ? (SIGNER_ROLE_LABEL[sig.signer_role] ?? sig.signer_role) : "Assinante"}
                      {" · "}
                      {new Date(sig.signed_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}
                    </p>
                    {sig.document_hash && (
                      <p className="break-all text-[10px] text-ink-soft">Hash do documento: {sig.document_hash}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
            <p className="text-xs text-ink-soft">
              Assinaturas eletrônicas coletadas pelo celular, com nome, CPF, selfie e registro de data, hora e IP
              guardados no sistema da Garcia Digital.
            </p>
          </section>
        )}
      </article>
    </div>
  );
}
