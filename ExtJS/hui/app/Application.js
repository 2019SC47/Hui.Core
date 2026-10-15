/**
 * The main application class. An instance of this class is created by app.js when it
 * calls Ext.application(). This is the ideal place to handle application launch and
 * initialization details.
 */
Ext.define('Hui.Application', {
    extend: 'Ext.app.Application',

    name: 'Hui',

    requires: [
        'Ext.window.MessageBox',
        // Ext.toast 由这个类挂上 Ext 命名空间：production 构建不做动态加载，
        // 不进 requires 就是全站 Ext.toast(...) 抛 "Ext.toast is not a function"（与 Ext.Msg 同一条理由）
        'Ext.window.Toast',
        'Hui.util.Api',
        'Hui.util.Session',
        // 动态页是普通脚本、没有 requires 机制，公共插件统一在这里进 manifest
        'Hui.plugin.GridLayout',
        // 列 renderer 在类求值时就要拿到工具类，逐页 requires 漏一个就是白屏
        'Hui.util.GridCrud',
        // 外壳开页签时要写最近打开，首页只读
        'Hui.util.HomePreferences'
    ],

    quickTips: false,
    platformConfig: {
        desktop: {
            quickTips: true
        }
    },

    launch: function () {
        var me = this;

        // MessageBox 每次弹出都重新读 buttonText 词表，实例配置 btnYesText 无效
        Ext.apply(Ext.window.MessageBox.prototype.buttonText, {
            ok: '知道了',
            yes: '确定',
            no: '取消',
            cancel: '取消'
        });

        Hui.util.Api.attachAjaxHook();

        Hui.util.Api.onUnauthorized = function () {
            me.showLogin();
        };

        // 登录视图与主视图共用这一个 Viewport，通过整体替换内容切换
        this.shell = Ext.create('Ext.container.Viewport', {
            layout: 'fit'
        });

        if (Hui.util.Session.getAccessToken()) {
            this.showMain();
        } else {
            this.showLogin();
        }
    },

    showMain: function () {
        this.currentView = Ext.create('Hui.view.main.Main');
        this.shell.removeAll();
        this.shell.add(this.currentView);
    },

    showLogin: function () {
        if (this.currentView && this.currentView.isXType('app-login')) {
            return;
        }
        this.currentView = Ext.create('Hui.view.login.Login');
        this.shell.removeAll();
        this.shell.add(this.currentView);

        // 地址栏里的路由要退回首页：下一个账号登录后按旧路由解析会落到"页面不存在"。
        // 必须走真实 hash 变更而不是 history.replaceState——Ext.util.History 的当前 token 存在内存里，
        // 只改地址栏不会同步，getToken() 仍返回旧路由
        if (location.hash && location.hash !== '#/') {
            location.hash = '#/';
        }
    },

    onAppUpdate: function () {
        Ext.Msg.confirm('Application Update', 'This application has an update, reload?',
            function (choice) {
                if (choice === 'yes') {
                    window.location.reload();
                }
            }
        );
    }
});
