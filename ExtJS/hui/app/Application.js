/**
 * The main application class. An instance of this class is created by app.js when it
 * calls Ext.application(). This is the ideal place to handle application launch and
 * initialization details.
 */
Ext.define('Hui.Application', {
    extend: 'Ext.app.Application',

    name: 'Hui',

    requires: [
        'Hui.util.Api',
        'Hui.util.Session',
        'Hui.util.Theme'
    ],

    quickTips: false,
    platformConfig: {
        desktop: {
            quickTips: true
        }
    },

    launch: function () {
        var me = this;

        // Ext 默认是英文按钮，确认框统一用中文动作词
        Ext.Msg.btnYesText = '确定';
        Ext.Msg.btnNoText = '取消';
        Ext.Msg.okText = '知道了';

        Hui.util.Theme.apply();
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
