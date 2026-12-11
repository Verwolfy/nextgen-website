// Tenant-scoped image object paths. Legacy flat paths are read-only and
// may be retained only by an owner already referencing that exact object.
// Never trust a browser-supplied path as proof that an object belongs to a seller.
const UUID='[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}';
const EXT='(?:png|jpg|webp)';
const categories=new Set(['logos','covers','products']);
const tenantPath=new RegExp('^('+[...categories].join('|')+')/('+UUID+')/('+UUID+')[.]'+EXT+'$','i');
const legacyPath=new RegExp('^('+[...categories].join('|')+')/('+UUID+')[.]'+EXT+'$','i');
export function mediaPathKind(path,category){
  if(typeof path!=='string'||!categories.has(category))return null;
  const m=tenantPath.exec(path);
  if(m&&m[1]===category)return {kind:'tenant',owner:m[2].toLowerCase()};
  const legacy=legacyPath.exec(path);
  return legacy&&legacy[1]===category?{kind:'legacy',owner:null}:null;
}
export function validMediaPath(path,category){
  return mediaPathKind(path,category)!==null;
}
export function canAttachMedia(path,category,seller,currentPath=null){
  if(path===null)return true;
  const kind=mediaPathKind(path,category);
  if(!kind)return false;
  if(kind.kind==='tenant')return kind.owner===seller?.toLowerCase();
  return currentPath===path;
}
export function newMediaPath(category,seller,objectId,ext){
  if(!categories.has(category)||!new RegExp('^'+UUID+'$','i').test(seller)
    ||!new RegExp('^'+UUID+'$','i').test(objectId)
    ||!['png','jpg','webp'].includes(ext))throw Error('Invalid media path');
  return category+'/'+seller.toLowerCase()+'/'+objectId.toLowerCase()+'.'+ext;
}
