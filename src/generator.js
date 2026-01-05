import { pollinations } from './pollinations.js'
import { openrouter } from './openrouter.js'
import { createDebugger } from './debug.js'

const debug = createDebugger('generator')

// Model whitelist - centralized model validation
const ALLOWED_MODELS = new Set([
  'openai'
])

// Provider chain - try in order until success
function getProviderChain() {
  if (process.env.FORCE_OPENROUTER === 'yes') {
    return [openrouter]
  }
  return [pollinations, openrouter]
}

const SYSTEM_PROMPT = `<instructions>
Given a function signature or description, generate a complete ES6 module.
Return ONLY the JavaScript code, no explanations or markdown

You can use unpkg.ai to import any module you can imagine.
Use this to generate dependencies to simplify your code. 
Don't use it for existing libraries.
When the task you are give is large and complex, use unpkg.ai to generate dependencies to simplify your code.

For example:
import { generatePalette } from 
  'https://unpkg.ai/esm/generatePalette(baseColor:string,count%3F:number,type%3F:"complementary"|"analogous"|"triadic"):{colors:{hex:string,rgb:string,hsl:string,name:string}[],scheme:string}.js';

IMPORTANT: Don't try to make large projects without using unpkg.ai to generate dependencies.

</instructions>`;

export const generator = {
  async generate(prompt, queryParams = {}) {
    const { model = 'openai' } = queryParams
    
    // Validate model against whitelist
    if (!ALLOWED_MODELS.has(model)) {
      throw new Error(`Model '${model}' is not whitelisted. Allowed models: ${Array.from(ALLOWED_MODELS).join(', ')}`)
    }
    
    const fullPrompt = `${SYSTEM_PROMPT}\n\n${prompt}`
    debug('Generating for prompt:', prompt)
    debug('Model:', model, '(validated)')
    debug('Full prompt length:', fullPrompt.length)
    
    // Try each provider in chain until success
    const providers = getProviderChain()
    const errors = []
    
    debug(`Provider chain: ${providers.length === 1 ? 'OpenRouter only' : 'Pollinations -> OpenRouter'}`)
    
    for (const provider of providers) {
      try {
        debug(`Trying provider: ${provider.constructor?.name || 'unknown'}`)
        const response = await provider.generate(fullPrompt, queryParams)
        debug('Got response from provider, length:', response.content.length)
        debug('Provider used:', response.provider)
        
        debug('Module generation successful')
        
        return {
          content: response.content.trim(),
          provider: response.provider
        }
        
      } catch (error) {
        debug(`Provider failed: ${error.message}`)
        errors.push(`${provider.generate.name || 'unknown'}: ${error.message}`)
      }
    }
    
    // All providers failed
    throw new Error(`All providers failed: ${errors.join(', ')}`)
  }
}

