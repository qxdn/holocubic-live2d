import type { Handler } from 'hono'
import { getCharacter, listCharacters } from '../core/character/registry.ts'
import { success } from '../utils/index.ts'

export const listCharactersHandler: Handler = (c) => {
  const data = listCharacters().map(({ id, name }) => ({ id, name }))
  return success(c, data, 'success', data.length)
}

/** 按注册 ID 返回角色的公开信息和已配置的语音能力。 */
export const getCharacterHandler: Handler = (c) => {
  const { id, name, renderModel, speech } = getCharacter(c.req.param('id')!)
  return success(c, {
    id,
    name,
    model: renderModel,
    capabilities: {
      asr: Boolean(speech?.asr),
      tts: Boolean(speech?.tts),
    },
  })
}
