const getUser = (req, res) => {
  if (req.isAuthenticated()) {
    return res.status(200).json(req.user);
  }
  res.status(401).json({ message: 'Authentication Error!' });
};

module.exports = { getUser };
