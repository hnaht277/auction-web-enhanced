import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import { Strategy as FacebookStrategy } from 'passport-facebook';
import { Strategy as TwitterStrategy } from 'passport-twitter';
import { Strategy as GitHubStrategy } from 'passport-github2';
import * as userModel from '../models/user.model.js';

// Serialize user vào session
passport.serializeUser((user, done) => {
  done(null, user.id);
});

// Deserialize user từ session
passport.deserializeUser(async (id, done) => {
  try {
    const user = await userModel.findById(id);
    done(null, user);
  } catch (error) {
    done(error, null);
  }
});

// ===================== SHARED OAUTH CALLBACK =====================
/**
 * Common OAuth callback logic for all providers.
 * Flow: find by provider → find by email → create new user.
 * @param {string} provider - OAuth provider name ('google', 'facebook', 'github')
 * @param {object} profile - OAuth profile object
 * @param {string} defaultName - Fallback display name (e.g. 'Google User')
 * @param {function} done - Passport done callback
 */
async function oauthCallback(provider, profile, defaultName, done) {
  try {
    // Kiểm tra xem user đã tồn tại chưa
    let user = await userModel.findByOAuthProvider(provider, profile.id);

    if (user) {
      // User đã tồn tại, đăng nhập
      return done(null, user);
    }

    // Kiểm tra email đã tồn tại chưa
    const email = profile.emails && profile.emails[0] ? profile.emails[0].value : null;
    if (email) {
      user = await userModel.findByEmail(email);
      if (user) {
        // Cập nhật OAuth provider cho user hiện có
        await userModel.addOAuthProvider(user.id, provider, profile.id);
        return done(null, user);
      }
    }

    // Tạo user mới
    const newUser = await userModel.add({
      email: email || `${provider}_${profile.id}@oauth.local`,
      fullname: profile.displayName || profile.username || defaultName,
      password_hash: null, // OAuth users không cần password
      address: '', // OAuth users chưa có address
      role: 'bidder',
      email_verified: true, // OAuth users đã verify email
      oauth_provider: provider,
      oauth_id: profile.id
    });

    done(null, newUser);
  } catch (error) {
    done(error, null);
  }
}

// ===================== GOOGLE STRATEGY =====================
passport.use(new GoogleStrategy({
  clientID: process.env.GOOGLE_CLIENT_ID,
  clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  callbackURL: process.env.GOOGLE_CALLBACK_URL || 'http://localhost:3005/account/auth/google/callback'
},
(accessToken, refreshToken, profile, done) => oauthCallback('google', profile, 'Google User', done)
));

// ===================== FACEBOOK STRATEGY =====================
passport.use(new FacebookStrategy({
  clientID: process.env.FACEBOOK_APP_ID,
  clientSecret: process.env.FACEBOOK_APP_SECRET,
  callbackURL: process.env.FACEBOOK_CALLBACK_URL || 'http://localhost:3005/account/auth/facebook/callback',
  profileFields: ['id', 'displayName', 'name', 'emails'],
  enableProof: true
},
(accessToken, refreshToken, profile, done) => oauthCallback('facebook', profile, 'Facebook User', done)
));

// ===================== TWITTER STRATEGY =====================
// DISABLED: Twitter API requires paid subscription ($100/month) for OAuth
// Free tier does not support OAuth since February 2023
/*
passport.use(new TwitterStrategy({
  consumerKey: process.env.TWITTER_CONSUMER_KEY,
  consumerSecret: process.env.TWITTER_CONSUMER_SECRET,
  callbackURL: process.env.TWITTER_CALLBACK_URL || 'http://localhost:3005/account/auth/twitter/callback',
  includeEmail: true
},
(token, tokenSecret, profile, done) => oauthCallback('twitter', profile, 'Twitter User', done)
));
*/

// ===================== GITHUB STRATEGY =====================
passport.use(new GitHubStrategy({
  clientID: process.env.GITHUB_CLIENT_ID,
  clientSecret: process.env.GITHUB_CLIENT_SECRET,
  callbackURL: process.env.GITHUB_CALLBACK_URL || 'http://localhost:3005/account/auth/github/callback'
},
(accessToken, refreshToken, profile, done) => oauthCallback('github', profile, 'GitHub User', done)
));

export default passport;
