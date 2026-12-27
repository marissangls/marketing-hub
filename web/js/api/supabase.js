// One shared connection to Supabase. The address and public key come from config.js.
const { url, key } = window.HUB_CONFIG || {};

export const supabase = url && key ? window.supabase.createClient(url, key) : null;

/** Calls an edge function and turns its answer into data or a readable error. */
export async function callFunction(name, body) {
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (!error) return data;
  let message = '';
  try {
    message = (await error.context.json()).error;
  } catch {
    // the server did not answer with JSON
  }
  throw new Error(message || 'Could not reach the server. Try again.');
}

export const callAccounts = (action, details = {}) => callFunction('accounts', { action, ...details });
