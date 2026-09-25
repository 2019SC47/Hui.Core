/*
 * This file launches the application by asking Ext JS to create
 * and launch() the Application class.
 */
Ext.application({
    extend: 'Hui.Application',

    name: 'Hui',

    requires: [
        // This will automatically load all classes in the Hui namespace
        // so that application classes do not need to require each other.
        'Hui.*'
    ]
});
