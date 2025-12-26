const { 
    Client, GatewayIntentBits, EmbedBuilder, ActionRowBuilder, 
    StringSelectMenuBuilder, ModalBuilder, TextInputBuilder, 
    TextInputStyle, ButtonBuilder, ButtonStyle, InteractionType 
} = require('discord.js');
const fs = require('fs');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds, 
        GatewayIntentBits.GuildMessages, 
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.DirectMessages
    ]
});

// --- الإعدادات الخاصة بك ---
const CONFIG = {
    ROLES: {
        ADMIN: "1453439610813153281",    // رتبة الإدارة
        PUBLISHER: "1454129471689981963" // رتبة اللي مسموح له ينشر
    },
    CHANNELS: {
        "discord_id": "1453439004916711426",
        "accounts": "1453439045639344218",
        "games": "1453439060725989478",
        "designs": "1453439079604682915",
        "coding": "1453439107907846144",
        "others": "1453439119777861643"
    }
};

const DB_FILE = './database.json';

// دالة لحفظ البيانات للداشبورد مستقبلاً
function saveAcceptedProduct(product) {
    let data = { accepted_products: [], logs: [] };
    if (fs.existsSync(DB_FILE)) {
        data = JSON.parse(fs.readFileSync(DB_FILE));
    }
    data.accepted_products.push(product);
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 4));
}

client.on('ready', () => {
    console.log(`✨ تم تشغيل البوت بنجاح: ${client.user.tag}`);
});

// --- 1. أمر السيت اب ---
client.on('messageCreate', async (message) => {
    if (message.content === '!setup') {
        if (!message.member.roles.cache.has(CONFIG.ROLES.PUBLISHER)) {
            return message.reply("⚠️ عذراً، هذا النظام مخصص للمشتركين فقط.");
        }

        const embed = new EmbedBuilder()
            .setTitle("🏪 نظام عرض المنتجات الاحترافي")
            .setDescription("اختر القسم الذي تود نشر منتجك فيه من القائمة بالأسفل.\nسيتم مراجعة طلبك من قبل الإدارة فور إرساله.")
            .setColor("#5865F2");

        const menu = new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId('select_cat')
                .setPlaceholder('إختر القسم المناسب...')
                .addOptions([
                    { label: 'ديسكورد ايدي', value: 'discord_id', emoji: '🆔' },
                    { label: 'حسابات', value: 'accounts', emoji: '🔐' },
                    { label: 'ألعاب', value: 'games', emoji: '🎮' },
                    { label: 'تصاميم', value: 'designs', emoji: '🎨' },
                    { label: 'برمجة', value: 'coding', emoji: '💻' },
                    { label: 'أخرى', value: 'others', emoji: '📦' }
                ])
        );

        await message.channel.send({ embeds: [embed], components: [menu] });
    }
});

// --- 2. التفاعل مع القائمة والـ Modals ---
client.on('interactionCreate', async (interaction) => {

    // فتح الـ Modal
    if (interaction.isStringSelectMenu() && interaction.customId === 'select_cat') {
        const modal = new ModalBuilder()
            .setCustomId(`modal_${interaction.values[0]}`)
            .setTitle('تفاصيل المنتج المراد عرضه');

        const nameInput = new TextInputBuilder().setCustomId('p_name').setLabel("اسم المنتج").setStyle(TextInputStyle.Short).setRequired(true);
        const priceInput = new TextInputBuilder().setCustomId('p_price').setLabel("السعر").setStyle(TextInputStyle.Short).setRequired(true);
        const descInput = new TextInputBuilder().setCustomId('p_desc').setLabel("الوصف الكامل").setStyle(TextInputStyle.Paragraph).setRequired(true);

        modal.addComponents(
            new ActionRowBuilder().addComponents(nameInput),
            new ActionRowBuilder().addComponents(priceInput),
            new ActionRowBuilder().addComponents(descInput)
        );

        await interaction.showModal(modal);
    }

    // استقبال بيانات الـ Modal وإرسالها للإدارة
    if (interaction.isModalSubmit() && interaction.customId.startsWith('modal_')) {
        const cat = interaction.customId.split('_')[1];
        const name = interaction.fields.getTextInputValue('p_name');
        const price = interaction.fields.getTextInputValue('p_price');
        const desc = interaction.fields.getTextInputValue('p_desc');

        const reviewEmbed = new EmbedBuilder()
            .setTitle("🔍 طلب عرض منتج جديد للمراجعة")
            .setColor("Orange")
            .addFields(
                { name: "👤 المعلن", value: `${interaction.user} (${interaction.user.id})` },
                { name: "📁 القسم", value: cat },
                { name: "📦 المنتج", value: name },
                { name: "💰 السعر", value: price },
                { name: "📝 الوصف", value: desc }
            );

        const btns = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId(`app_${cat}_${interaction.user.id}`).setLabel("قبول ✅").setStyle(ButtonStyle.Success),
            new ButtonBuilder().setCustomId(`rej_${interaction.user.id}`).setLabel("رفض ❌").setStyle(ButtonStyle.Danger)
        );

        await interaction.reply({ content: "✅ تم إرسال طلبك للإدارة، سيصلك رد قريباً في الخاص.", ephemeral: true });
        
        // إرسال الطلب للإدارة (ممكن تعدل الروم هنا)
        await interaction.channel.send({ content: `🔔 <@&${CONFIG.ROLES.ADMIN}> طلب جديد!`, embeds: [reviewEmbed], components: [btns] });
    }

    // --- 3. أزرار الإدارة (قبول/رفض) ---
    if (interaction.isButton()) {
        if (!interaction.member.roles.cache.has(CONFIG.ROLES.ADMIN)) {
            return interaction.reply({ content: "❌ عذراً، هذا الأمر للإدارة فقط.", ephemeral: true });
        }

        // زر القبول
        if (interaction.customId.startsWith('app_')) {
            const [, cat, userId] = interaction.customId.split('_');
            const data = interaction.message.embeds[0].fields;

            const finalEmbed = new EmbedBuilder()
                .setTitle(`🛒 منتج جديد: ${data[2].value}`)
                .setDescription(data[4].value)
                .addFields({ name: "💰 السعر", value: `**${data[3].value}**`, inline: true })
                .setAuthor({ name: `البائع: ${interaction.client.users.cache.get(userId)?.username || "Unknown"}` })
                .setColor("Green")
                .setThumbnail(interaction.client.users.cache.get(userId)?.displayAvatarURL())
                .setFooter({ text: "تواصل مع البائع للشراء" })
                .setTimestamp();

            const targetChan = client.channels.cache.get(CONFIG.CHANNELS[cat]);
            if (targetChan) {
                await targetChan.send({ embeds: [finalEmbed] });
                saveAcceptedProduct({ name: data[2].value, price: data[3].value, seller: userId, date: new Date() });
            }

            await interaction.message.delete();
            await interaction.reply({ content: "✅ تم قبول المنتج ونشره بنجاح.", ephemeral: true });
        }

        // زر الرفض
        if (interaction.customId.startsWith('rej_')) {
            const userId = interaction.customId.split('_')[1];
            const modal = new ModalBuilder().setCustomId(`rejmodal_${userId}`).setTitle("سبب رفض المنتج");
            const reasonInput = new TextInputBuilder().setCustomId('reason').setLabel("اكتب سبب الرفض").setStyle(TextInputStyle.Paragraph).setRequired(true);
            modal.addComponents(new ActionRowBuilder().addComponents(reasonInput));
            await interaction.showModal(modal);
        }
    }

    // إرسال سبب الرفض في الخاص
    if (interaction.isModalSubmit() && interaction.customId.startsWith('rejmodal_')) {
        const userId = interaction.customId.split('_')[1];
        const reason = interaction.fields.getTextInputValue('reason');
        const user = await client.users.fetch(userId);

        try {
            await user.send(`❌ تم رفض طلب عرض منتجك.\n**السبب:** ${reason}`);
        } catch (e) { console.log("Can't DM user"); }

        await interaction.message?.delete().catch(() => {});
        await interaction.reply({ content: "تم إرسال سبب الرفض للعضو وحذف الطلب.", ephemeral: true });
    }
});

client.login("TOKEN_HERE");
