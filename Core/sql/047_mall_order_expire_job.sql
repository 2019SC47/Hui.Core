insert into sys_job (id, code, name, job_class, cron, args, enabled, created_at)
select gen_random_uuid(),
       'mall-order-expire',
       '商城未支付订单超时关闭',
       'Hui.Core.Mall.MallOrderExpireJob, Hui.Core.Mall.Application',
       '0 */1 * * * ?',
       null,
       true,
       now()
where not exists (select 1 from sys_job where code = 'mall-order-expire');
