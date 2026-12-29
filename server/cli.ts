import { configuration } from './config.ts';
import { database, migrate, transaction, audit } from './db.ts';
import { seedDemo } from './seed.ts';
import { hashPassword, generatePassword } from './auth.ts';
import { loginName } from '../shared/pilot.ts';
import { randomUUID } from 'node:crypto';
const cfg = configuration(),
  pool = database(cfg.DATABASE_URL);
try {
  const command = process.argv[2];
  if (command === 'migrate') {
    await migrate(pool);
    console.log('数据库迁移完成');
  } else if (command === 'bootstrap-admin') {
    const openId = process.argv[3];
    if (!openId) throw Error('请提供经过核验的飞书 open_id');
    await transaction(pool, async (c) => {
      await c.query('SELECT pg_advisory_xact_lock(791904)');
      if (
        (await c.query("SELECT 1 FROM settings WHERE key='admin_initialized'"))
          .rowCount
      )
        throw Error('管理员初始化入口已关闭');
      const person = (
        await c.query(
          'SELECT * FROM people WHERE tenant_key=$1 AND app_id=$2 AND open_id=$3 FOR UPDATE',
          [cfg.FEISHU_TENANT_KEY, cfg.FEISHU_APP_ID, openId],
        )
      ).rows[0];
      if (!person || person.provider_status !== 'active')
        throw Error('指定人员必须先完成本应用飞书认证且身份有效');
      await c.query(
        "UPDATE people SET role='super_admin',approval_status='approved',version=version+1 WHERE id=$1",
        [person.id],
      );
      await c.query(
        "INSERT INTO settings(key,value) VALUES('admin_initialized','true')",
      );
      await audit(c, null, 'bootstrap_admin', person.id, null, null, {
        source: 'server_cli',
      });
    });
    console.log('管理员已初始化，请重新登录');
  } else if (command === 'bootstrap-local-admin') {
    const login = loginName.parse(process.argv[3] ?? ''),
      name = (process.argv[4] ?? '').trim() || login;
    const temporary = process.env.ADMIN_PASSWORD || generatePassword();
    await transaction(pool, async (c) => {
      await c.query('SELECT pg_advisory_xact_lock(791904)');
      if (
        (
          await c.query(
            "SELECT 1 FROM people WHERE role='super_admin' AND approval_status='approved' AND NOT local_disabled LIMIT 1",
          )
        ).rowCount
      )
        throw Error('已存在有效管理员；请用管理员账号在人员页创建其他账号');
      if (
        (
          await c.query('SELECT 1 FROM people WHERE lower(login)=lower($1)', [
            login,
          ])
        ).rowCount
      )
        throw Error('登录名已存在');
      const id = randomUUID();
      await c.query(
        "INSERT INTO people(id,tenant_key,app_id,open_id,name,login,password_hash,password_updated_at,must_change_password,approval_status,role) VALUES($1,'local','local',$2,$3,$2,$4,now(),true,'approved','super_admin')",
        [id, login, name, await hashPassword(temporary)],
      );
      await c.query(
        "INSERT INTO settings(key,value) VALUES('admin_initialized','true') ON CONFLICT(key) DO NOTHING",
      );
      await audit(c, null, 'bootstrap_local_admin', id, null, null, {
        source: 'server_cli',
        login,
      });
    });
    // Printed once for the operator; the database keeps only the hash.
    console.log(`本地管理员已创建：登录名 ${login}，首次登录必须修改密码`);
    console.log(`TEMPORARY_PASSWORD=${temporary}`);
  } else if (command === 'seed-demo') {
    await seedDemo(pool, process.argv[3] ?? '');
    console.log('已复制演示项目；未导入演示身份或浏览器数据');
  } else
    throw Error(
      '可用命令：migrate / bootstrap-admin <open_id> / bootstrap-local-admin <login> [name] / seed-demo <operator_id>',
    );
} finally {
  await pool.end();
}
