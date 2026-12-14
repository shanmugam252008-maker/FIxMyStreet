const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const nodemailer = require('nodemailer');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');

const signToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

const sanitizeUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  role: user.role,
  whatsappConsent: user.whatsappConsent,
  authorityId: user.authorityId || null,
  createdAt: user.createdAt,
});

const getMailer = () => {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) return null;
  return nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT) || 587,
    secure: String(process.env.SMTP_SECURE) === 'true',
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
};

exports.register = async (req, res, next) => {
  try {
    const { name, email, phone, password, confirmPassword, whatsappConsent } = req.body;

    if (!name || !email || !phone || !password) {
      return next(new ApiError(400, 'Name, email, phone, and password are required.'));
    }
    if (password.length < 8) {
      return next(new ApiError(400, 'Password must be at least 8 characters long.'));
    }
    if (confirmPassword !== undefined && password !== confirmPassword) {
      return next(new ApiError(400, 'Passwords do not match.'));
    }

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return next(new ApiError(409, 'An account with this email already exists.'));
    }

    const user = await User.create({
      name,
      email,
      phone,
      password,
      whatsappConsent: Boolean(whatsappConsent),
      role: 'citizen', // never trust client role
    });

    const token = signToken(user);
    res.status(201).json({
      success: true,
      message: 'Registration successful.',
      token,
      user: sanitizeUser(user),
    });
  } catch (error) {
    if (error.code === 11000) {
      return next(new ApiError(409, 'An account with this email already exists.'));
    }
    next(error);
  }
};

exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return next(new ApiError(400, 'Email and password are required.'));
    }

    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
    if (!user) {
      return next(new ApiError(401, 'Invalid email or password.'));
    }
    if (!user.isActive) {
      return next(new ApiError(403, 'Your account has been deactivated. Contact support.'));
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return next(new ApiError(401, 'Invalid email or password.'));
    }

    const token = signToken(user);
    res.json({
      success: true,
      message: 'Login successful.',
      token,
      user: sanitizeUser(user),
    });
  } catch (error) {
    next(error);
  }
};

exports.getMe = async (req, res, next) => {
  try {
    res.json({ success: true, user: sanitizeUser(req.user) });
  } catch (error) {
    next(error);
  }
};

exports.updateMe = async (req, res, next) => {
  try {
    const { name, phone, whatsappConsent } = req.body;
    const user = await User.findById(req.user._id);
    if (!user) return next(new ApiError(404, 'User not found.'));

    if (name !== undefined) user.name = name.trim();
    if (phone !== undefined) user.phone = phone;
    if (whatsappConsent !== undefined) user.whatsappConsent = Boolean(whatsappConsent);

    await user.save();
    res.json({ success: true, message: 'Profile updated.', user: sanitizeUser(user) });
  } catch (error) {
    next(error);
  }
};

exports.forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) return next(new ApiError(400, 'Email is required.'));

    const generic = {
      success: true,
      message: 'If an account exists for this email, password reset instructions will be sent.',
    };

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) return res.json(generic);

    const rawToken = user.createPasswordResetToken();
    await user.save({ validateBeforeSave: false });

    const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
    const resetLink = `${clientUrl}/reset-password/${rawToken}`;

    const mailer = getMailer();
    if (!mailer) {
      console.log('\n[FixMyStreet] Password reset link (SMTP not configured):');
      console.log(`User: ${user.email}`);
      console.log(`Link: ${resetLink}`);
      console.log('This link expires in 15 minutes.\n');
      return res.json(generic);
    }

    await mailer.sendMail({
      from: process.env.SMTP_FROM || 'FixMyStreet <no-reply@fixmystreet.local>',
      to: user.email,
      subject: 'Reset your FixMyStreet password',
      text: `You requested a password reset for FixMyStreet.\n\nReset your password: ${resetLink}\n\nThis link expires in 15 minutes. If you did not request this, you can ignore this email.`,
    });

    return res.json(generic);
  } catch (error) {
    // Avoid leaking token state
    next(error);
  }
};

exports.resetPassword = async (req, res, next) => {
  try {
    const { token } = req.params;
    const { password, confirmPassword } = req.body;

    if (!token) return next(new ApiError(400, 'Reset token is required.'));
    if (!password || password.length < 8) return next(new ApiError(400, 'Password must be at least 8 characters long.'));
    if (confirmPassword !== undefined && password !== confirmPassword) return next(new ApiError(400, 'Passwords do not match.'));

    const hashed = crypto.createHash('sha256').update(token).digest('hex');
    const user = await User.findOne({
      resetPasswordToken: hashed,
      resetPasswordExpires: { $gt: new Date() },
    }).select('+resetPasswordToken +resetPasswordExpires');

    if (!user) return next(new ApiError(400, 'Reset token is invalid or has expired.'));

    user.password = password;
    user.resetPasswordToken = null;
    user.resetPasswordExpires = null;
    await user.save();

    const jwtToken = signToken(user);
    res.json({
      success: true,
      message: 'Password reset successful.',
      token: jwtToken,
      user: sanitizeUser(user),
    });
  } catch (error) {
    next(error);
  }
};
