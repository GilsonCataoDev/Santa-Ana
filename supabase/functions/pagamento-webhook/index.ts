import { createClient } from 'npm:@supabase/supabase-js@2.49.1';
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
  status_pagamento: z.enum(['approved', 'pending', 'rejected']).optional().default('approved'),
  valor: z.number().nonnegative().optional(),
});

async function validarAssinaturaMercadoPago(
  secret: string,
  xSignature: string | null,
  xRequestId: string | null,
  dataId: string,
): Promise<boolean> {
  if (!xSignature) return false;
  const partes = Object.fromEntries(
    xSignature.split(',').map((parte) => {
      const [k, v] = parte.trim().split('=', 2);
      return [k, v];
    }),
  );

  const ts = partes.ts;
  const v1 = partes.v1;
  if (!ts || !v1) return false;

  const manifest = `id:${dataId};request-id:${xRequestId ?? ''};ts:${ts};`;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const assinaturaBytes = await crypto.subtle.sign('HMAC', key, encoder.encode(manifest));
  const esperadoHex = Array.from(new Uint8Array(assinaturaBytes))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  return esperadoHex.toLowerCase() === v1.toLowerCase();
}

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

    const { type, action, data, pedido_id, status_pagamento, valor } = parsed.data;
    const gatewayPaymentId = String(data.id);

    const mpToken = Deno.env.get('MERCADOPAGO_ACCESS_TOKEN');
    const modoProducaoMp = Boolean(mpToken && !mpToken.startsWith('coloque-aqui'));
    const webhookSecret = Deno.env.get('MERCADOPAGO_WEBHOOK_SECRET');

    if (modoProducaoMp && (!webhookSecret || webhookSecret.startsWith('coloque-aqui'))) {
      return Response.json(
        {
          error:
            'MERCADOPAGO_WEBHOOK_SECRET é obrigatória quando MERCADOPAGO_ACCESS_TOKEN está configurado.',
        },
        { status: 500, headers: corsHeaders },
      );
    }

    if (webhookSecret && !webhookSecret.startsWith('coloque-aqui')) {
      const valido = await validarAssinaturaMercadoPago(
        webhookSecret,
        xSignature,
        xRequestId,
        gatewayPaymentId,
      );
      if (!valido) {
        return Response.json(
          { error: 'Assinatura HMAC inválida.' },
          { status: 401, headers: corsHeaders },
        );
      }
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!supabaseUrl || !serviceRoleKey) {
      return Response.json(
        { error: 'Variáveis SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY ausentes.' },
        { status: 500, headers: corsHeaders },
      );
    }

    let resolvedPedidoId = pedido_id;
    let resolvedStatus = status_pagamento;
    let resolvedValor = valor;
    let payloadCompleto: Record<string, unknown> = body as Record<string, unknown>;

    if (modoProducaoMp && mpToken) {
      const mpRes = await fetch(`https://api.mercadopago.com/v1/payments/${gatewayPaymentId}`, {
        headers: { Authorization: `Bearer ${mpToken}` },
      });

      if (!mpRes.ok) {
        return Response.json(
          { error: 'Não foi possível consultar pagamento no Mercado Pago.' },
          { status: 502, headers: corsHeaders },
        );
      }

      const mpPayment = (await mpRes.json()) as {
        external_reference?: string;
        status?: string;
        transaction_amount?: number;
      };

      if (mpPayment.external_reference) {
        resolvedPedidoId = mpPayment.external_reference;
      }
      if (
        mpPayment.status === 'approved' ||
        mpPayment.status === 'pending' ||
        mpPayment.status === 'rejected'
      ) {
        resolvedStatus = mpPayment.status;
      }
      if (typeof mpPayment.transaction_amount === 'number') {
        resolvedValor = mpPayment.transaction_amount;
      }
      payloadCompleto = { webhook: body, consulta_mp: mpPayment };
    }

    if (!resolvedPedidoId) {
      return Response.json(
        {
          status: 'ignorado',
          mensagem:
            'Configure MERCADOPAGO_ACCESS_TOKEN ou envie pedido_id no payload de teste local.',
          gateway_payment_id: gatewayPaymentId,
          type,
          action: action ?? null,
        },
        { status: 202, headers: corsHeaders },
      );
    }

    const serviceClient = createClient(supabaseUrl, serviceRoleKey);

    const { data: pedido, error: pedidoError } = await serviceClient
      .from('pedido')
      .select('id, status, total')
      .eq('id', resolvedPedidoId)
      .maybeSingle();

    if (pedidoError || !pedido) {
      return Response.json(
        { error: 'Pedido não encontrado.' },
        { status: 404, headers: corsHeaders },
      );
    }

    const { error: pagError } = await serviceClient.from('pagamento').upsert(
      {
        pedido_id: pedido.id,
        gateway: 'mercado_pago',
        gateway_id: gatewayPaymentId,
        status: resolvedStatus,
        valor: resolvedValor ?? pedido.total,
        payload: payloadCompleto,
      },
      { onConflict: 'gateway,gateway_id' },
    );

    if (pagError) {
      return Response.json({ error: pagError.message }, { status: 500, headers: corsHeaders });
    }

    let novoStatusPedido = pedido.status;
    if (resolvedStatus === 'approved' && pedido.status === 'aguardando_pagamento') {
      const { error: updError } = await serviceClient
        .from('pedido')
        .update({ status: 'confirmado' })
        .eq('id', pedido.id)
        .eq('status', 'aguardando_pagamento');

      if (updError) {
        return Response.json({ error: updError.message }, { status: 500, headers: corsHeaders });
      }
      novoStatusPedido = 'confirmado';
    }

    return Response.json(
      {
        status: 'ok',
        pedido_id: pedido.id,
        status_pagamento: resolvedStatus,
        status_pedido: novoStatusPedido,
      },
      { status: 200, headers: corsHeaders },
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
