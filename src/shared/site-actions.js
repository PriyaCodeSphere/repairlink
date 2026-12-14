export async function readState() {
  const response = await fetch(new URL('./catalog.json',import.meta.url), {credentials:'omit'});
  if(!response.ok) throw new Error('The catalog is unavailable.');
  return response.json();
}
export const definition = {
  name:'get_site_state',
  description:'Read the public fictional demo catalog, prices, compatibility, limits and partner links. Call before answering about any site facts. Changes nothing; no live stock or appointments.',
  effect:'read',
  inputSchema:{type:'object',properties:{},additionalProperties:false},
  execute:readState
};
export function registerActions(actions){actions.register(definition);}
