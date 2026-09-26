window.AppConfig = {
    appTitle: 'Hui',

    auth: {
        // mock: app 内置假数据；api: 走 baseUrl 真实接口。
        // 本机两条服务分开占端口，避免互相顶掉：Core Host = 5000，契约桩 = 5001
        // （`node ExtJS/mock/contract-stub.mjs 5001`）。对真 Host 联调时把 baseUrl 改回 5000。
        mode: 'api',
        baseUrl: 'http://localhost:5001/api/v1/',
        systemCode: 'extjs'
    }
};
