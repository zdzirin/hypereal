import { z } from 'zod'
import { exhibitionPlan, strictExhibitionPlan, TEXT_MODEL } from './curator'

export const IMAGE_MODEL = 'google/gemini-nano-banana-3'

const base = 'https://openrouter.ai/api/v1'
const credits = z.object({
  data: z.object({
    limit: z.number().nullable(),
    limit_remaining: z.number().nullable(),
    limit_reset: z.string().nullable(),
    usage: z.number(),
  }),
})

export class OpenRouter {
  constructor(
    private apiKey: string,
    private request = fetch,
  ) {}

  private async call(path: string, body?: object) {
    const result = await this.request(base + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        Authorization: 'Bearer ' + this.apiKey,
        'Content-Type': 'application/json',
        'X-Title': 'Hypereal',
      },
      redirect: 'error',
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(body ? 150_000 : 12_000),
    })
    // Never log upstream payloads or headers.
    if (!result.ok) throw new Error(`OpenRouter ${path} returned ${result.status}`)
    return result.json()
  }

  async balance() {
    return credits.parse(await this.call('/key')).data
  }

  async plan(prompt: string) {
    const schema = z.toJSONSchema(strictExhibitionPlan, { target: 'draft-7' })
    delete schema.$schema
    const data = await this.call('/chat/completions', {
      model: TEXT_MODEL,
      messages: [{ role: 'user', content: prompt }],
      response_format: {
        type: 'json_schema',
        json_schema: { name: 'exhibition', strict: true, schema },
      },
      max_tokens: 9000,
    })
    try {
      return {
        value: exhibitionPlan.parse(JSON.parse(data.choices[0].message.content)),
        cost: z.number().nonnegative().optional().parse(data.usage?.cost),
      }
    } catch {
      throw new Error('The proposed exhibition did not satisfy the catalogue format')
    }
  }

  async image(prompt: string, ratio: string, size: '1K' | '2K' = '1K', reference?: string) {
    const content = reference
      ? [
          { type: 'text', text: prompt },
          { type: 'image_url', image_url: { url: reference } },
        ]
      : prompt
    const data = await this.call('/chat/completions', {
      model: IMAGE_MODEL,
      modalities: ['image', 'text'],
      messages: [{ role: 'user', content }],
      image_config: { aspect_ratio: ratio, image_size: size },
      max_tokens: 8192,
    })
    const url: unknown = data?.choices?.[0]?.message?.images?.[0]?.image_url?.url
    if (typeof url !== 'string' || !/^data:image\/(?:png|jpeg|webp);base64,/.test(url)) {
      throw new Error('Nano Banana returned no image')
    }
    return {
      bytes: Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'),
      cost: z.number().nonnegative().optional().parse(data.usage?.cost),
    }
  }
}
