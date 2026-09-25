/**
 * 带清除按钮的文本框。
 */
Ext.define('Hui.component.ClearText', {
    extend: 'Ext.form.field.Text',

    alias: 'widget.hui-cleartext',

    triggers: {
        clear: {
            focusCls: 'x-fa fa-times',
            tooltip: '清除',
            handler: function (trigger) {
                trigger.field.setValue(null);
            }
        }
    }
});
