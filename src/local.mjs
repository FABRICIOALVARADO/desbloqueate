import {DatabaseSync} from 'node:sqlite';
import {readFileSync,mkdirSync} from 'node:fs';
import {dirname} from 'node:path';
export class LocalDatabase{
 constructor(file){mkdirSync(dirname(file),{recursive:true});this.db=new DatabaseSync(file);this.db.exec('PRAGMA journal_mode=WAL');if(!this.db.prepare("SELECT name FROM sqlite_master WHERE name='orders'").get())this.db.exec(readFileSync(new URL('../drizzle/0000_comandas.sql',import.meta.url),'utf8'))}
 products(){return {results:this.db.prepare('SELECT data,version FROM products').all()}}
 session(t){return this.db.prepare('SELECT role FROM sessions WHERE token=? AND expires>?').get(t,Date.now())}
 login(t,r,e){this.db.prepare('DELETE FROM sessions WHERE expires<=?').run(Date.now());this.db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(t,r,e)}
 logout(t){this.db.prepare('DELETE FROM sessions WHERE token=?').run(t)}
 saveProduct(id,d,v){return {meta:v?this.db.prepare('UPDATE products SET data=?,version=version+1 WHERE id=? AND version=?').run(d,id,v):this.db.prepare('INSERT OR IGNORE INTO products VALUES(?,?,1)').run(id,d)}}
 history(date,before){return this.db.prepare("SELECT * FROM orders WHERE date(created,'-5 hours')=? AND id<? ORDER BY id DESC LIMIT 101").all(date,before)}
 board(){return this.db.prepare("SELECT * FROM orders WHERE status IN ('Pendiente','En preparación','Listo') ORDER BY id").all()}
 prior(r){return this.db.prepare('SELECT id FROM orders WHERE request_id=?').get(r)}
 insertOrder(r){this.db.prepare('INSERT OR IGNORE INTO orders(request_id,place,note,lines,total,apart,status,created,updated) VALUES(?,?,?,?,?,?,?,?,?)').run(r.request_id,r.place,r.note,r.lines,r.total,0,r.status,r.created,r.updated)}
 changeStatus(id,old,next){return {meta:this.db.prepare('UPDATE orders SET status=?,updated=? WHERE id=? AND status=?').run(next,new Date().toISOString(),id,old)}}
}
