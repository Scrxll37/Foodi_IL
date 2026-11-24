<?php

require_once __DIR__ . '/phpmailer/src/PHPMailer.php';
require_once __DIR__ . '/phpmailer/src/SMTP.php';
require_once __DIR__ . '/phpmailer/src/Exception.php';

use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\SMTP;
use PHPMailer\PHPMailer\Exception;

if (!defined('SMTP_CONF')) {
    $host   = env('SMTP_HOST', env('MAIL_HOST', 'smtp.gmail.com'));
    $port   = (int) env('SMTP_PORT', env('MAIL_PORT', 587));
    $user   = trim((string) env('SMTP_USER', env('MAIL_USERNAME', '')));
    $pass   = str_replace(' ', '', (string) env('SMTP_PASS', env('MAIL_PASSWORD', '')));
    $secure = strtolower(trim((string) env('SMTP_SECURE', env('MAIL_ENCRYPTION', 'tls'))));
    $from   = trim((string) env('SMTP_FROM', env('MAIL_FROM_ADDRESS', '')));
    $name   = env('SMTP_FROM_NAME', env('MAIL_FROM_NAME', 'Foodi'));

    if (empty($from)) {
        $from = $user ?: 'noreply@foodi.com';
    }

    define('SMTP_CONF', [
        'host'   => $host,
        'port'   => $port,
        'user'   => $user,
        'pass'   => $pass,
        'secure' => $secure,
        'from'   => $from,
        'name'   => $name,
    ]);
}

class EmailSender {
    private $mail;


    
public function __construct() {
        $this->mail = new PHPMailer(true);
        try {
            $this->mail->isSMTP();
            $this->mail->Host       = SMTP_CONF['host'];
            $this->mail->SMTPAuth   = !empty(SMTP_CONF['user']);
            $this->mail->Username   = SMTP_CONF['user'];
            $this->mail->Password   = SMTP_CONF['pass'];
            $this->mail->SMTPSecure = (SMTP_CONF['secure'] === 'ssl' || SMTP_CONF['secure'] === 'tls') ? SMTP_CONF['secure'] : '';
            $this->mail->Port       = SMTP_CONF['port'];
            $this->mail->CharSet    = 'UTF-8';
            $this->mail->SMTPOptions = [
                'ssl' => [
                    'verify_peer'       => false,
                    'verify_peer_name'  => false,
                    'allow_self_signed' => true,
                ],
            ];
            if (!empty(SMTP_CONF['from'])) {
                $this->mail->setFrom(SMTP_CONF['from'], SMTP_CONF['name'] ?? 'Foodi');
                $this->mail->addReplyTo(SMTP_CONF['from'], SMTP_CONF['name'] ?? 'Foodi');
            }
        } catch (Exception $e) {
            error_log("PHPMailer initialization error: " . $e->getMessage());
        }
    }

    public function getLastError(): string {
        return $this->mail->ErrorInfo ?? '';
    }

    private function getEmailHeader() {
        return '
        <table width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
                <td style="height:4px;background-color:#F25C05;line-height:4px;font-size:4px;">&nbsp;</td>
            </tr>
            <tr>
                <td style="background-color:#0F172A;padding:32px 28px 28px 28px;text-align:center;">
                    <p style="margin:0 0 6px 0;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif;font-size:28px;letter-spacing:4px;color:#F25C05;text-transform:uppercase;font-weight:900;">FOODI</p>
                    <p style="margin:0;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif;font-size:11px;font-weight:600;color:#94A3B8;letter-spacing:2.5px;text-transform:uppercase;">Saveurs Gourmandes &bull; Sécurité Garantie</p>
                </td>
            </tr>
        </table>';
    }

    private function getEmailFooter() {
        $year = date('Y');
        return '
        <table width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
                <td style="background-color:#0F172A;padding:28px 24px;text-align:center;border-top:1px solid #1E293B;">
                    <p style="margin:0 0 8px 0;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif;font-size:12px;letter-spacing:2px;color:#F25C05;text-transform:uppercase;font-weight:800;">Foodi Restaurant App</p>
                    <p style="margin:0 0 14px 0;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif;font-size:11px;color:#64748B;line-height:1.6;">
                        Plateforme de commande et délices culinaires livrés chez vous.<br>
                        Besoin d&rsquo;aide ? Contactez notre support &agrave; <a href="mailto:support@foodi.com" style="color:#F25C05;text-decoration:none;">support@foodi.com</a>
                    </p>
                    <p style="margin:0;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif;font-size:10.5px;color:#475569;line-height:1.4;">
                        &copy; ' . $year . ' Foodi Inc. Tous droits réservés.
                    </p>
                </td>
            </tr>
        </table>';
    }

    private function wrapEmail($bodyContent) {
        return '<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<title>Foodi</title>
<style>
    @import url("https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap");
    body { margin:0; padding:0; background-color:#F1F5F9; -webkit-text-size-adjust:100%; -ms-text-size-adjust:100%; }
    table { border-collapse:collapse; }
    @media screen and (max-width:600px) {
        .email-outer-pad { padding:14px 8px !important; }
        .email-inner-pad { padding:24px 18px !important; }
    }
</style>
</head>
<body style="background-color:#F1F5F9;margin:0;padding:0;">
<table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#F1F5F9;">
    <tr>
        <td align="center" class="email-outer-pad" style="padding:28px 12px;">
            <table width="580" cellpadding="0" cellspacing="0" border="0" style="max-width:580px;width:100%;border-radius:20px;overflow:hidden;box-shadow:0 12px 35px -4px rgba(15,23,42,0.08);background-color:#ffffff;border:1px solid #E2E8F0;">
                <tr><td>' . $this->getEmailHeader() . '</td></tr>
                <tr>
                    <td class="email-inner-pad" style="background-color:#ffffff;padding:34px 30px;">
                        ' . $bodyContent . '
                    </td>
                </tr>
                <tr><td>' . $this->getEmailFooter() . '</td></tr>
            </table>
        </td>
    </tr>
</table>
</body>
</html>';
    }

    private function getCodeBox($code, $label = 'Code de Confirmation') {
        return '
        <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0;">
            <tr>
                <td style="background-color:#FFF7ED;border:2px dashed #FDBA74;border-radius:18px;padding:24px 16px;text-align:center;">
                    <p style="margin:0 0 10px 0;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif;font-size:11px;font-weight:800;color:#C2410C;letter-spacing:2.5px;text-transform:uppercase;">' . $label . '</p>
                    <p style="margin:0;font-family:\'Courier New\',Courier,monospace;font-size:42px;font-weight:900;letter-spacing:14px;color:#0F172A;line-height:1;">' . $code . '</p>
                    <p style="margin:12px 0 0 0;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif;font-size:11.5px;font-weight:600;color:#9A3412;">
                        &#9201; Ce code expire dans <strong>10 minutes</strong>
                    </p>
                </td>
            </tr>
        </table>';
    }

    private function getStatusBadge($text, $bgColor = '#FFF7ED', $textColor = '#C2410C', $borderColor = '#FFEDD5') {
        return '<span style="display:inline-block;background-color:' . $bgColor . ';color:' . $textColor . ';border:1px solid ' . $borderColor . ';padding:6px 16px;border-radius:999px;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif;font-size:11px;font-weight:800;letter-spacing:1px;text-transform:uppercase;">' . $text . '</span>';
    }

    private function getPrimaryButton($text, $url) {
        return '
        <table cellpadding="0" cellspacing="0" border="0" style="margin:24px auto 16px auto;">
            <tr>
                <td style="border-radius:999px;background-color:#F25C05;" align="center" bgcolor="#F25C05">
                    <a href="' . $url . '" style="display:inline-block;padding:15px 36px;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif;font-size:13px;font-weight:800;color:#ffffff;text-decoration:none;letter-spacing:1px;text-transform:uppercase;border-radius:999px;">' . $text . ' &rarr;</a>
                </td>
            </tr>
        </table>';
    }

    private function getAlertBox($text, $type = 'warning') {
        $styles = [
            'warning' => ['bg' => '#FFF7ED', 'border' => '#F25C05', 'text' => '#9A3412', 'icon' => '&#9888;'],
            'danger'  => ['bg' => '#FEF2F2', 'border' => '#EF4444', 'text' => '#991B1B', 'icon' => '&#128683;'],
            'info'    => ['bg' => '#F0F9FF', 'border' => '#0284C7', 'text' => '#075985', 'icon' => '&#128712;'],
            'success' => ['bg' => '#F0FDF4', 'border' => '#16A34A', 'text' => '#166534', 'icon' => '&#10003;'],
        ];
        $s = $styles[$type] ?? $styles['warning'];
        return '
        <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:16px 0;">
            <tr>
                <td style="background-color:' . $s['bg'] . ';border-left:4px solid ' . $s['border'] . ';border-radius:12px;padding:14px 18px;">
                    <p style="margin:0;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif;font-size:13px;color:' . $s['text'] . ';line-height:1.6;">' . $text . '</p>
                </td>
            </tr>
        </table>';
    }

    public function sendVerificationEmail($to, $name, $verificationCode) {
        try {
            $this->mail->clearAddresses();
            $this->mail->addAddress($to, $name);
            $this->mail->isHTML(true);
            $this->mail->Subject = 'Code de confirmation - Foodi';
            $html = $this->getVerificationEmailTemplate($name, $verificationCode);
            $this->mail->Body = $html;
            $this->mail->AltBody = "Bonjour $name,\n\nVotre code de confirmation est : $verificationCode\n\nCe code expirera dans 10 minutes.\n\nFoodi";
            if ($this->mail->send()) {
                return true;
            } else {
                error_log("Email sending failed to $to: " . $this->mail->ErrorInfo);
                return false;
            }
        } catch (Exception $e) {
            error_log("Email sending error to $to: " . $e->getMessage());
            return false;
        }
    }

    public function sendLoginVerificationEmail($to, $name, $verificationCode) {
        try {
            $this->mail->clearAddresses();
            $this->mail->addAddress($to, $name);
            $this->mail->isHTML(true);
            $this->mail->Subject = 'Connexion détectée - Code de sécurité Foodi';
            $html = $this->getLoginVerificationEmailTemplate($name, $verificationCode);
            $this->mail->Body = $html;
            $this->mail->AltBody = "Bonjour $name,\n\nUne tentative de connexion a été détectée sur votre compte.\n\nCode de sécurité : $verificationCode\n\nCe code expirera dans 10 minutes.\n\nFoodi Security Team";
            if ($this->mail->send()) {
                return true;
            } else {
                error_log("Email sending failed to $to: " . $this->mail->ErrorInfo);
                return false;
            }
        } catch (Exception $e) {
            error_log("Email sending error to $to: " . $e->getMessage());
            return false;
        }
    }

    public function sendEmailChangeVerificationEmail($to, $name, $verificationCode) {
        try {
            $this->mail->clearAddresses();
            $this->mail->addAddress($to, $name);
            $this->mail->isHTML(true);
            $this->mail->Subject = 'Modification d’adresse email - Code de sécurité Foodi';
            $html = $this->getEmailChangeVerificationEmailTemplate($name, $verificationCode);
            $this->mail->Body = $html;
            $this->mail->AltBody = "Bonjour $name,\n\nVous avez demandé le changement de votre adresse email.\n\nCode de confirmation : $verificationCode\n\nCe code expirera dans 10 minutes.\n\nFoodi Security Team";
            if ($this->mail->send()) {
                return true;
            } else {
                error_log("Email sending failed to $to: " . $this->mail->ErrorInfo);
                return false;
            }
        } catch (Exception $e) {
            error_log("Email sending error to $to: " . $e->getMessage());
            return false;
        }
    }

    public function sendPasswordResetEmail($to, $name, $resetLink) {
        try {
            $this->mail->clearAddresses();
            $this->mail->addAddress($to, $name);
            $this->mail->isHTML(true);
            $this->mail->Subject = 'Réinitialisation de votre mot de passe - Foodi';
            $html = $this->getPasswordResetEmailTemplate($name, $resetLink);
            $this->mail->Body = $html;
            $this->mail->AltBody = "Bonjour $name,\n\nPour réinitialiser votre mot de passe, cliquez sur ce lien :\n$resetLink\n\nCe lien expire dans 60 minutes.\n\nFoodi";
            if ($this->mail->send()) {
                return true;
            } else {
                error_log("Email sending failed to $to: " . $this->mail->ErrorInfo);
                return false;
            }
        } catch (Exception $e) {
            error_log("Email sending error to $to: " . $e->getMessage());
            return false;
        }
    }

    private function getVerificationEmailTemplate($name, $code) {
        $body = '
        <div style="text-align:center;">
            ' . $this->getStatusBadge('&#9993; Inscription Foodi') . '
            <p style="margin:18px 0 6px 0;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif;font-size:24px;font-weight:900;color:#0F172A;letter-spacing:-0.5px;">Confirmez votre compte</p>
            <p style="margin:0;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif;font-size:14px;color:#475569;line-height:1.6;">
                Bonjour <strong>' . htmlspecialchars($name, ENT_QUOTES, 'UTF-8') . '</strong>, bienvenue sur Foodi&nbsp;! Saisissez le code suivant pour activer votre profil&nbsp;:
            </p>
        </div>

        ' . $this->getCodeBox($code, 'Code de validation') . '

        ' . $this->getAlertBox('<strong>Conseil de sécurité :</strong> Ne partagez ce code avec personne. Notre équipe ne vous demandera jamais votre code secret.', 'info') . '

        <p style="margin:24px 0 0 0;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif;font-size:12.5px;color:#64748B;line-height:1.6;text-align:center;">
            Si vous n&rsquo;avez pas initié cette inscription, vous pouvez ignorer cet email en toute tranquillité.
        </p>';

        return $this->wrapEmail($body);
    }

    private function getLoginVerificationEmailTemplate($name, $code) {
        $body = '
        <div style="text-align:center;">
            ' . $this->getStatusBadge('&#128274; Alerte Sécurité', '#FEF2F2', '#991B1B', '#FECACA') . '
            <p style="margin:18px 0 6px 0;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif;font-size:24px;font-weight:900;color:#0F172A;letter-spacing:-0.5px;">Nouvel appareil détecté</p>
            <p style="margin:0;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif;font-size:14px;color:#475569;line-height:1.6;">
                Bonjour <strong>' . htmlspecialchars($name, ENT_QUOTES, 'UTF-8') . '</strong>, une tentative de connexion a été détectée sur votre compte Foodi.
            </p>
        </div>

        ' . $this->getCodeBox($code, 'Code d&rsquo;autorisation') . '

        ' . $this->getAlertBox('<strong>Avis de sécurité important :</strong><br>&bull; Ce code est strictement personnel.<br>&bull; Si vous <strong>n&rsquo;êtes pas</strong> à l&rsquo;origine de cette tentative, changez immédiatement votre mot de passe.', 'danger') . '

        <p style="margin:20px 0 0 0;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif;font-size:12.5px;color:#64748B;line-height:1.6;text-align:center;">
            Ce contrôle automatique garantit la protection de vos données et de vos moyens de paiement.
        </p>';

        return $this->wrapEmail($body);
    }

    private function getEmailChangeVerificationEmailTemplate($name, $code) {
        $body = '
        <div style="text-align:center;">
            ' . $this->getStatusBadge('&#128221; Modification Profil', '#F0FDF4', '#166534', '#BBF7D0') . '
            <p style="margin:18px 0 6px 0;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif;font-size:24px;font-weight:900;color:#0F172A;letter-spacing:-0.5px;">Confirmation du nouvel email</p>
            <p style="margin:0;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif;font-size:14px;color:#475569;line-height:1.6;">
                Bonjour <strong>' . htmlspecialchars($name, ENT_QUOTES, 'UTF-8') . '</strong>, vous avez demandé à associer cette adresse email à votre compte Foodi.
            </p>
        </div>

        ' . $this->getCodeBox($code, 'Code de confirmation') . '

        ' . $this->getAlertBox('<strong>Sécurité :</strong> Si vous n&rsquo;êtes pas à l&rsquo;origine de cette demande, ignorez cet email et vos identifiants actuels resteront inchangés.', 'warning') . '

        <p style="margin:20px 0 0 0;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif;font-size:12.5px;color:#64748B;line-height:1.6;text-align:center;">
            Ce contrôle protège votre compte Foodi et vos commandes en cours.
        </p>';

        return $this->wrapEmail($body);
    }

    private function getPasswordResetEmailTemplate($name, $resetLink) {
        $body = '
        <div style="text-align:center;">
            <p style="margin:0 0 8px 0;font-size:38px;">&#128273;</p>
            <p style="margin:0 0 6px 0;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif;font-size:24px;font-weight:900;color:#0F172A;letter-spacing:-0.5px;">Réinitialisation de mot de passe</p>
            <p style="margin:0;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif;font-size:14px;color:#475569;line-height:1.6;">
                Bonjour <strong>' . htmlspecialchars($name, ENT_QUOTES, 'UTF-8') . '</strong>, nous avons reçu une demande pour réinitialiser le mot de passe de votre compte Foodi.
            </p>

            ' . $this->getPrimaryButton('Changer mon mot de passe', htmlspecialchars($resetLink, ENT_QUOTES, 'UTF-8')) . '

            <p style="margin:16px 0 0 0;font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif;font-size:12px;color:#94A3B8;word-break:break-all;">
                Ou collez ce lien sécurisé dans votre navigateur :<br>
                <a href="' . htmlspecialchars($resetLink, ENT_QUOTES, 'UTF-8') . '" style="color:#F25C05;text-decoration:underline;">' . htmlspecialchars($resetLink, ENT_QUOTES, 'UTF-8') . '</a>
            </p>
        </div>

        ' . $this->getAlertBox('<strong>Attention :</strong> Ce lien expirera dans <strong>60 minutes</strong>. Si vous n&rsquo;avez pas demandé cette réinitialisation, ignorez ce message, votre mot de passe reste inchangé.', 'warning') . '';

        return $this->wrapEmail($body);
    }
}