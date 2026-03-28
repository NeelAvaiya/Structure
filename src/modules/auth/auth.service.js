import ApiError from "../../common/utils/api-error.js";
import { genrateAccessToken, genrateRefreshToken, genrateResetToken, verifyRefreshToken } from "../../common/utils/jwt.utils.js";
import User from "./auth.model.js";

const hashToken = (token) => crypto.createHash("sha256").update(rawToken).digest("hex");

const register = async ({name, email, password, role}) => {

    const existing = await User.findOne({email})
    if(existing) throw ApiError.conflict("Email already exists")

    const {rawToken, hashedToken} = genrateResetToken()
    
    const user = await User.create({
        name,
        email,
        password,
        role,
        verificationToken: hashedToken
    })
    console.log(':::::::::::', user)

    //TODO: send an email to user with token: rawToken

    const userObj = user.toObject() 
    delete userObj.password
    delete userObj.verificationToken

    return userObj
}

const login = async ({email, password}) => {
    //take email and find user in DB
    // check if pass is correct
    // check if verified or not

    const user = await User.findOne({email}).select("+password")
    if(!user) throw ApiError.unauthorized("Invalide email or password")

    // some how check password
    
    if(!User.isverified){
        throw ApiError.forbidden("please verify your email")
    }

    const accessToken = genrateAccessToken({id: user._id, role: user.role})
    const refreshToken = genrateRefreshToken({id: user._id})

    user.refreshToken = hashToken(refreshToken)
    await user.save({validateBeforeSave: false})

    const userObj = user.toObject()
    delete userObj.password
    delete userObj.refreshToken

    return {user: userObj, accessToken, refreshToken}

};

const refresh = async (token) => {
    if(!token) throw ApiError.unauthorized("Refresh token missing");
    const decode = verifyRefreshToken(token)


    const user = User.findById(decode._id).select("+refreshToken")
    if(!user) throw ApiError.unauthorized("User not found")

        if(user.refreshToken !== hashToken(token)){ 
            throw ApiError.unauthorized("Invalid refresh Token");
        }

    const accessToken = genrateAccessToken({id: user._id, role: user.role})
    const refreshToken = genrateRefreshToken({id: user._id})

    user.refreshToken = hashToken(refreshToken)
    await user.save({validateBeforeSave: false})

    const userObj = user.toObject()
    delete userObj.password
    delete userObj.refreshToken

    return { accessToken, refreshToken };
};

const logout = async (userId) => {
    // const user = await User.findById(userId);
    // if(!user) throw ApiError.unauthorized("User not found");

    // user.refreshToken = undefined;
    // await user.save({ validateBeforeSave: false});

     await User.findById(userId, {refreshToken: null})
}

const forgotPassword = async (email) => {
    const user = await User.findOne({email})
    if(!user) throw ApiError.notfound("No account with that email");

    const {rawToken, hashToken} = genrateRefreshToken()
    user.resetPasswordToken = hashToken
    user.resetPasswordExpires = Date.now() + 15 * 60 * 1000

    await user.save()

    //TODO: mail bhejna nahi aata
}

export {register}