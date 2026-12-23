# Simulador de Horário

Aplicação para construir o horário mensal de uma equipa de enfermagem por turnos.

- Este repositório tem só o código. Não tem nomes, horários nem regras de pessoas.
- As contas e os dados ficam no Firebase (Authentication e Firestore). Só o dono e os e-mails autorizados por ele leem ou alteram os dados.
- `config.js` tem os dados públicos do projeto Firebase.
- `firestore.rules` tem as regras de acesso. Antes de as publicar no Firebase, troque `EMAIL_DO_DONO` pelo e-mail do dono.

**Nunca juntar aqui** cópias de segurança, PDF do SISQUAL, Excel da Hemodinâmica ou ficheiros de regras da equipa.
