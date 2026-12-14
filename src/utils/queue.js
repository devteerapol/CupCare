export const batch = pending => pending.slice(0,500);

export function remaining(current,sent,results) {
  const accepted = new Set(results.filter(item=>['inserted','duplicate','rejected'].includes(item.status)).map(item=>item.id));
  const done = new Set(sent.filter(item=>accepted.has(item.id)).map(item=>item.id));
  if(!done.size)throw Error('No acknowledgement');
  return current.filter(item=>!done.has(item.id));
}

