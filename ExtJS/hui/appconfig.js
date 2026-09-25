window.AppConfig = {
    appTitle: 'Hui',

    auth: {
        // mock: app 内置假数据；api: 走 baseUrl 真实接口（Core Host 默认 http://localhost:5000，
        // Host 不可用时可先跑 ExtJS/mock/contract-stub.mjs 顶同一端口）
        mode: 'api',
        baseUrl: 'http://localhost:5000/api/v1/',
        systemCode: 'extjs'
    }
};
