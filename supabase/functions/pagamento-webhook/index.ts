import { z } from 'npm:zod@3.24.2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, x-signature, x-request-id',
};

const MercadoPagoWebhookSchema = z.object({
  id: z.union([z.string(), z.number()]).optional(),
  type: z.string().min(1, 'Campo type é obrigatório'),
  action: z.string().optional(),
  data: z.object({
    id: z.union([z.string(), z.number()]),
  }),
  pedido_id: z.string().uuid().optional(),
});

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return Response.json(
      { error: 'Método não permitido. Use POST.' },
      { status: 405, headers: corsHeaders },
    );
  }

  try {
    const xSignature = req.headers.get('x-signature');
    const xRequestId = req.headers.get('x-request-id');

    const body = await req.json();
    const parsed = MercadoPagoWebhookSchema.safeParse(body);

    if (!parsed.success) {
      return Response.json(
        { error: 'Payload de webhook inválido', detalhes: parsed.error.flatten() },
        { status: 400, headers: corsHeaders },
      );
    }

    const { type, action, data, pedido_id } = parsed.data;

    // TODO:
    // 1. Validar assinatura HMAC (`x-signature`) usando `MERCADOPAGO_WEBHOOK_SECRET`.
    // 2. Garantir idempotência pelo `gateway_id` (`data.id`) na tabela `public.pagamento`.
    // 3. Quando pagamento Pix for aprovado, atualizar `public.pagamento.status` e mudar
    //    `public.pedido.status` para `'confirmado'` (usando SUPABASE_SERVICE_ROLE_KEY).
    // 4. Não chamar o gateway nesta etapa de estrutura inicial.

    return Response.json(
      {
        status: 'todo',
        mensagem: 'Esqueleto pagamento-webhook (Mercado Pago Pix) pronto para implementação.',
        evento_recebido: {
          type,
          action: action ?? null,
          gateway_payment_id: String(data.id),
          pedido_id: pedido_id ?? null,
          assinatura_presente: Boolean(xSignature),
          request_id_presente: Boolean(xRequestId),
        },
      },
      { status: 202, headers: corsHeaders },
    );
  } catch (err) {
    return Response.json(
      {
        error: 'Erro ao processar webhook',
        detalhe: err instanceof Error ? err.message : String(err),
      },
      { status: 400, headers: corsHeaders },
    );
  }
});
